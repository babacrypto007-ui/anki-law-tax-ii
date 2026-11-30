$p = "docs\app\app.js"
$t = Get-Content $p -Raw
$t = $t.Replace("function blank() { return { ivl: 0, ease: 2.5, due: 0, s: 0, r: 0, w: 0, t: 0 }; }", "function blank() { return { ivl: 0, ease: 2.5, due: 0, s: 0, r: 0, w: 0, lapses: 0, t: 0 }; }")
$t = $t.Replace("if (q === 'again') return { days: 0, min: ivl === 0 ? AGAIN_FIRST : AGAIN_LATER };", "if (q === 'again') return { days: 0, min: (r.lapses || 0) > 0 ? AGAIN_LATER : AGAIN_FIRST };")
$t = $t.Replace("      r.w++;`n      r.ease = Math.max(1.3, (r.ease || 2.5) - 0.2);", "      r.w++;`n      r.lapses = (r.lapses || 0) + 1;`n      r.ease = Math.max(1.3, (r.ease || 2.5) - 0.2);")
Set-Content $p $t -Encoding utf8
Select-String -Path $p -Pattern "lapses" | ForEach-Object { $_.LineNumber.ToString() + ": " + $_.Line.Trim() }
