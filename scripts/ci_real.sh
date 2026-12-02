#!/bin/sh
set -eu
# Explicit preparation with network. Runtime test then uses offline model flags.
dnf -y install chromium
mkdir -p local
git clone https://github.com/jpereiratrindade/SSA-K.git local/kernel
git -C local/kernel checkout c3ee6056743abe0a480c94e5cea6b8781c1e75b6
cmake -S local/kernel -B local/kernel/build/release -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build local/kernel/build/release --parallel 2
ctest --test-dir local/kernel/build/release --output-on-failure
python3 -m venv local/venv
local/venv/bin/pip install -r local/kernel/adapters/requirements.txt
python3 local/kernel/scripts/prepare_fixtures.py
model_path=$(local/venv/bin/python -c "from huggingface_hub import snapshot_download; print(snapshot_download('Systran/faster-whisper-tiny',revision='d90ca5fe260221311c53c58e660288d3deb8d356'))")
export SSAK_ROOT="$PWD/local/kernel" SSAK_MODEL="$model_path" SSAK_PYTHON="$PWD/local/venv/bin/python" SSA_FIXTURES="$PWD/local/kernel/local/fixtures"
export SSA_CHROMIUM="$(command -v chromium-browser || command -v chromium)"
npm ci
python3 tests/real_kernel.py
