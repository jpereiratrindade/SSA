#include "httplib.h"
#include <nlohmann/json.hpp>
#include <openssl/crypto.h>
#include <openssl/rand.h>
#include <sys/stat.h>
#include <fcntl.h>
#include <unistd.h>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <mutex>
#include <regex>
#include <csignal>
#include <chrono>
using json = nlohmann::json;
namespace fs = std::filesystem;
using Clock = std::chrono::steady_clock;
constexpr size_t media_limit = 50 * 1024 * 1024;
static httplib::Server *active = nullptr;
static void stop(int) { if (active) active->stop(); }
static std::string random_id() {
 unsigned char bytes[32];
 if (RAND_bytes(bytes, sizeof bytes) != 1) throw std::runtime_error("Random source unavailable");
 std::string out;
 for (auto b : bytes) { out += "0123456789abcdef"[b >> 4]; out += "0123456789abcdef"[b & 15]; }
 return out;
}
static bool equal(const std::string &a, const std::string &b) {
 return a.size() == b.size() && CRYPTO_memcmp(a.data(), b.data(), a.size()) == 0;
}
static std::string read_file(const fs::path &p) {
 std::ifstream f(p, std::ios::binary);
 if (!f) throw std::runtime_error("Required file unavailable");
 return {std::istreambuf_iterator<char>(f), {}};
}
static std::string secret(const fs::path &p, bool create) {
 int fd = open(p.c_str(), O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK);
 if (fd < 0 && errno == ENOENT && create) {
  auto value = random_id();
  fd = open(p.c_str(), O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
  if (fd < 0) throw std::runtime_error("Cannot provision private access file");
  auto n = write(fd, value.data(), value.size()); close(fd);
  if (n != static_cast<ssize_t>(value.size())) throw std::runtime_error("Cannot write access file");
  return value;
 }
 struct stat st{};
 if (fd < 0) throw std::runtime_error("Private credential unavailable");
 if (fstat(fd, &st) || !S_ISREG(st.st_mode) || (st.st_mode & 0077) || st.st_uid != geteuid() || st.st_size > 4096) {
  close(fd); throw std::runtime_error("Credential must be owned by operator, regular, private (0600), <=4096 bytes");
 }
 char buf[4097]; auto n = read(fd, buf, sizeof buf); close(fd);
 if (n < 16) throw std::runtime_error("Credential too short");
 std::string out(buf, n);
 while (!out.empty() && (out.back()=='\n' || out.back()=='\r')) out.pop_back();
 if (out.find_first_of("\r\n") != out.npos) throw std::runtime_error("Invalid credential");
 return out;
}
static void error(httplib::Response &res, int status, const std::string &code) {
 res.status = status;
 res.set_content(json{{"code",code},{"message",code},{"retryable",status==503},{"request_id",random_id()}}.dump(), "application/json");
}
static bool allowed(const std::string &method, const std::string &path) {
 if (method == "GET") return std::regex_match(path, std::regex(R"(/v1/(health|doctor|capabilities|jobs|transcripts|jobs/[a-zA-Z0-9-]+|transcripts/[a-zA-Z0-9-]+(/(segments|verify|export|metadata))?))"));
 if (method == "POST") return path=="/v1/media" || path=="/v1/jobs" || std::regex_match(path, std::regex(R"(/v1/(jobs/[a-zA-Z0-9-]+/(cancel|retry)|transcripts/[a-zA-Z0-9-]+/(reviews|metadata)))"));
 return false;
}
struct Session { std::string csrf; Clock::time_point expires; };
int main(int argc, char **argv) {
 try {
  umask(0077);
  if (argc != 3 || std::string(argv[1]) != "--config") throw std::runtime_error("Usage: ssa --config FILE.json");
  auto c = json::parse(read_file(argv[2]));
  int port = c.value("port",8790);
  if (port<1024 || port>65535) throw std::runtime_error("Invalid port");
  auto url = c.at("kernel_url").get<std::string>();
  if (!std::regex_match(url, std::regex(R"(http://127\.0\.0\.1:[0-9]{1,5})"))) throw std::runtime_error("Kernel must be explicit HTTP IPv4 loopback URL with port");
  auto token = secret(c.at("kernel_token_file"),false);
  auto access = secret(c.at("access_file"),true);
  auto base = fs::canonical("/proc/self/exe").parent_path();
  auto web = fs::canonical(c.value("web_root",(base/"../share/ssa/web").string()));
  // Load only explicitly selected static assets; no runtime path resolution from requests.
  std::map<std::string,std::pair<std::string,std::string>> assets;
  for (const auto &item : fs::recursive_directory_iterator(web)) {
   if (item.is_symlink()) throw std::runtime_error("Symlink in web bundle");
   if (!item.is_regular_file()) continue;
   auto ext=item.path().extension().string();
   std::string mime = ext==".html" ? "text/html" : ext==".css" ? "text/css" : ext==".js" ? "text/javascript" : "";
   if (!mime.empty()) assets["/"+fs::relative(item.path(),web).generic_string()]={read_file(item.path()),mime+"; charset=utf-8"};
  }
  if (!assets.contains("/index.html")) throw std::runtime_error("Missing web bundle");
  assets["/"]=assets.at("/index.html");
  std::mutex mu;
  std::map<std::string,Session> sessions;
  unsigned attempts=0; auto window=Clock::now();
  std::string origin="http://127.0.0.1:"+std::to_string(port);
  httplib::Server http; active=&http;
  http.new_task_queue=[] {return new httplib::ThreadPool(4);};
  http.set_payload_max_length(media_limit);
  http.set_read_timeout(30); http.set_write_timeout(30);
  http.set_default_headers({{"Cache-Control","no-store"},{"X-Content-Type-Options","nosniff"},{"Referrer-Policy","no-referrer"},{"Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"},{"X-Frame-Options","DENY"}});
  auto session_id=[port](const httplib::Request &r) {
   auto cookie=r.get_header_value("Cookie"); std::smatch m;
   if (std::regex_search(cookie,m,std::regex("(?:^|;\\s*)ssa_session_"+std::to_string(port)+"=([0-9a-f]{64})(?:;|$)"))) return m[1].str();
   return std::string{};
  };
  http.set_pre_routing_handler([&](const auto &r,auto &res) {
   using H=httplib::Server::HandlerResponse;
   res.set_header("X-Request-ID",random_id());
   if (r.get_header_value("Host") != "127.0.0.1:"+std::to_string(port)) {error(res,403,"HOST_DENIED");return H::Handled;}
   if ((r.has_header("Origin") && r.get_header_value("Origin")!=origin) || r.get_header_value("Sec-Fetch-Site")=="cross-site") {error(res,403,"ORIGIN_DENIED");return H::Handled;}
   if (r.method!="GET" && r.get_header_value("Origin")!=origin) {error(res,403,"ORIGIN_REQUIRED");return H::Handled;}
   if (r.path.starts_with("/api/") || r.path=="/session" || r.path=="/logout") {
    std::lock_guard lock(mu);
    auto it=sessions.find(session_id(r));
    if (it==sessions.end() || it->second.expires<Clock::now()) {error(res,401,"SESSION_REQUIRED");return H::Handled;}
    if (r.method!="GET" && !equal(r.get_header_value("X-SSA-CSRF"),it->second.csrf)) {error(res,403,"CSRF_DENIED");return H::Handled;}
   }
   if (r.method=="POST" && r.path!="/api/v1/media" && (r.get_header_value_u64("Content-Length")>1024*1024 || r.has_header("Transfer-Encoding"))) {error(res,413,"JSON_TOO_LARGE");return H::Handled;}
   return H::Unhandled;
  });
  http.Post("/login",[&](const auto &r,auto &res) {
   std::lock_guard lock(mu);
   if (Clock::now()-window>std::chrono::minutes(1)) {window=Clock::now();attempts=0;}
   if (++attempts>10) {error(res,429,"LOGIN_RATE_LIMIT");return;}
   auto j=json::parse(r.body,nullptr,false);
   if (!j.is_object() || !j.contains("access_code") || !j["access_code"].is_string() || !equal(j["access_code"].template get<std::string>(),access)) {error(res,401,"ACCESS_DENIED");return;}
   std::erase_if(sessions,[](auto &s){return s.second.expires<Clock::now();});
   if (sessions.size()>=64) {error(res,429,"SESSION_LIMIT");return;}
   auto id=random_id(),csrf=random_id();
   sessions[id]={csrf,Clock::now()+std::chrono::hours(8)};
   res.set_header("Set-Cookie","ssa_session_"+std::to_string(port)+"="+id+"; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800");
   res.set_content(json{{"csrf",csrf},{"profile","single-operator"}}.dump(),"application/json");
  });
  http.Get("/session",[&](const auto &r,auto &res) {
   std::lock_guard lock(mu);
   res.set_content(json{{"csrf",sessions.at(session_id(r)).csrf},{"profile","single-operator"},{"kernel_url",url}}.dump(),"application/json");
  });
  http.Post("/logout",[&](const auto &r,auto &res) {
   std::lock_guard lock(mu);sessions.erase(session_id(r));
   res.set_header("Set-Cookie","ssa_session_"+std::to_string(port)+"=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");res.set_content("{}","application/json");
  });
  auto headers=[&](const httplib::Request &r) {
   httplib::Headers out={{"Authorization","Bearer "+token}};
   for (const auto *name:{"Idempotency-Key","X-Filename"}) if(r.has_header(name)) out.emplace(name,r.get_header_value(name));
   return out;
  };
  auto relay=[](const httplib::Result &result,httplib::Response &res) {
   if (!result) {error(res,503,"KERNEL_UNAVAILABLE");return;}
   res.status=result->status;
   res.set_content(result->body,"application/json; charset=utf-8");
   if(result->has_header("X-Request-ID")) res.set_header("X-Kernel-Request-ID",result->get_header_value("X-Request-ID"));
  };
  http.Post("/api/v1/media",[&](const httplib::Request &r,httplib::Response &res,const httplib::ContentReader &content) {
   if (r.get_header_value("Content-Type")!="application/octet-stream") {error(res,415,"OCTET_STREAM_REQUIRED");return;}
   // tmpfile is unlinked and owner-private; only bounded chunks enter RAM.
   auto closer=[](FILE *f) { fclose(f); };
   std::unique_ptr<FILE,decltype(closer)> file(tmpfile(),closer);
   if(!file) {error(res,503,"TEMP_UNAVAILABLE");return;}
   size_t size=0;
   bool ok=content([&](const char *data,size_t n) {
    if(n>media_limit-size) return false;
    size+=n; return fwrite(data,1,n,file.get())==n;
   });
   if(!ok || !size) {error(res,400,"UPLOAD_INTERRUPTED");return;}
   fflush(file.get());
   httplib::Client client(url);client.set_connection_timeout(3);client.set_read_timeout(60);client.set_write_timeout(60);
   auto result=client.Post("/v1/media",headers(r),size,[&](size_t offset,size_t length,httplib::DataSink &sink) {
    char buf[65536]; auto n=pread(fileno(file.get()),buf,std::min(length,sizeof buf),offset);
    return n>0 && sink.write(buf,n);
   },"application/octet-stream");
   relay(result,res);
  });
  auto proxy=[&](const httplib::Request &r,httplib::Response &res) {
   auto path=r.path.substr(4);
   if (!allowed(r.method,path) || (r.method=="POST" && path=="/v1/media")) {error(res,403,"ROUTE_DENIED");return;}
   std::string query;
   for(auto &[k,v]:r.params) {
    bool valid=(k=="offset" || k=="limit" || k=="version") ? std::regex_match(v,std::regex("-?[0-9]{1,9}")) : k=="format" && std::regex_match(v,std::regex("txt|json|srt|vtt|handoff"));
    if(!valid) {error(res,400,"QUERY_DENIED");return;}
    query+=(query.empty()?"?":"&")+k+"="+v;
   }
   httplib::Client client(url);client.set_connection_timeout(3);client.set_read_timeout(60);client.set_write_timeout(30);
   if(r.method=="GET") relay(client.Get(path+query,headers(r)),res);
   else relay(client.Post(path+query,headers(r),r.body,"application/json"),res);
  };
  http.Get(R"(/api/.*)",proxy);http.Post(R"(/api/.*)",proxy);
  http.Get(R"(/.*)",[&](const auto &r,auto &res) {
   auto it=assets.find(r.path);
   if(it==assets.end()) {error(res,404,"NOT_FOUND");return;}
   res.set_content(it->second.first,it->second.second);
  });
  http.set_exception_handler([](const auto &,auto &res,std::exception_ptr){error(res,400,"INVALID_REQUEST");});
  http.set_error_handler([](const auto &,auto &res){if(res.body.empty())error(res,res.status,"HTTP_REJECTED");});
  std::signal(SIGTERM,stop);std::signal(SIGINT,stop);
  std::cerr<<"SSA mono-operator: "<<origin<<" (access code in configured private file)\n";
  if(!http.listen("127.0.0.1",port)) throw std::runtime_error("Cannot bind SSA loopback port");
 } catch(const std::exception &e) {std::cerr<<"SSA: "<<e.what()<<'\n';return 1;}
}
