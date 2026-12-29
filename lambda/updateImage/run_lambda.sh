#!/bin/bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
python-lambda-local -f lambda_handler lambda_function.py event.json
