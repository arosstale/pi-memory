#!/usr/bin/env bash
# test.sh — validate pi-memory package
set -e
cd "$(dirname "$0")/.."
echo "=== pi-memory check ==="
echo "1. TypeScript compile..."
npx tsc --noEmit && echo "  PASS" || { echo "  FAIL"; exit 1; }
echo "2. Package integrity..."
node -e "const p=require('./package.json');['name','version','pi'].forEach(f=>{if(!p[f]){console.error('Missing '+f);process.exit(1)}});console.log('  PASS: '+p.name+' v'+p.version)"
echo "=== All checks passed ==="
