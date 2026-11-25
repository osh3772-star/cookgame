#!/usr/bin/env bash
# Fast Roslyn compile check for Overcooked.Runtime + Overcooked.EditModeTests without launching Unity.
# Reuses the reference/define lists from Unity's last Bee build (.rsp) and swaps in the current source files.
# Usage: bash Tools/compile_check.sh   (run from unity/Overcooked2URP). Exit code 0 = both assemblies compile.
set -u
cd "$(dirname "$0")/.."
E="/c/Program Files/Unity/Hub/Editor/6000.3.29f1/Editor/Data"
DOTNET="$E/NetCoreRuntime/dotnet.exe"
CSC="$E/DotNetSdkRoslyn/csc.dll"
OUT="${COMPILE_CHECK_OUT:-${TMPDIR:-/tmp}/oc2_compile_check_$$}"
mkdir -p "$OUT"
OW=$(cygpath -m "$OUT")
RT_RSP=$(ls Library/Bee/artifacts/*/Overcooked.Runtime.rsp | head -1)
TS_RSP=$(ls Library/Bee/artifacts/*/Overcooked.EditModeTests.rsp | head -1)

make_rsp() { # $1 src rsp, $2 out dll, $3 source dir, $4 out rsp, $5 extra ref
  grep -v '^"Assets/\|^Assets/\|^-out:\|^-refout:\|^-r:.*Overcooked.Runtime\(.ref\)\?.dll' "$1" > "$4"
  echo "-out:\"$2\"" >> "$4"
  [ -n "${5:-}" ] && echo "-r:\"$5\"" >> "$4"
  find "$3" -name '*.cs' | sed 's/.*/"&"/' >> "$4"
}
make_rsp "$RT_RSP" "$OW/Overcooked.Runtime.dll" Assets/Scripts "$OUT/rt.rsp"
"$DOTNET" "$CSC" -nologo @"$OUT/rt.rsp" 2>&1 | grep -E 'error|warning CS0(108|114|162|168|219|414)' | grep -v '^\s*$'
RT=${PIPESTATUS[0]}
if [ "$RT" != "0" ]; then echo "RUNTIME COMPILE FAILED"; exit 1; fi
make_rsp "$TS_RSP" "$OW/Overcooked.EditModeTests.dll" Assets/Tests/EditMode "$OUT/ts.rsp" "$OW/Overcooked.Runtime.dll"
"$DOTNET" "$CSC" -nologo @"$OUT/ts.rsp" 2>&1 | grep -E 'error' 
TS=${PIPESTATUS[0]}
if [ "$TS" != "0" ]; then echo "TEST COMPILE FAILED"; exit 1; fi
echo "COMPILE OK (runtime + editmode tests)"
