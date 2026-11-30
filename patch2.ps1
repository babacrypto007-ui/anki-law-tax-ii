$p = "docs\app\app.js"
$t = Get-Content $p -Raw
$t = $t.Replace("      slim[id] = [r.ivl, r.ease, r.due, r.s, r.r, r.w, r.t];", "      slim[id] = [r.ivl, r.ease, r.due, r.s, r.r, r.w, r.t, r.lapses || 0];")
$t = $t.Replace("        if (Array.isArray(v) && v.length >= 7) {`n          const [ivl, ease, due, s, right, wrong, t] = v.map(num);", "        if (Array.isArray(v) && v.length >= 7) {`n          const [ivl, ease, due, s, right, wrong, t, lapses] = v.map(num);")
$t = $t.Replace("          r.t = Math.max(num(r.t), t);`n        } else if (Array.isArray(v) && v.length >= 5) {", "          r.t = Math.max(num(r.t), t);`n          r.lapses = Math.max(num(r.lapses), lapses || 0);`n        } else if (Array.isArray(v) && v.length >= 5) {")
Set-Content $p $t -Encoding utf8
node --check $p
Select-String -Path $p -Pattern "lapses" | ForEach-Object { $_.LineNumber.ToString() + ": " + $_.Line.Trim() }
