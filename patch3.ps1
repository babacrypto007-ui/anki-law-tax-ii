$p = "test_sched.js"
$t = [IO.File]::ReadAllText($p)
$t = $t.Replace("  const stats = doc.getElementById('stats').textContent;`n  eq('Zähler: fällig vorhanden', /fällig/.test(stats), stats.trim());`n  eq('Zähler: gelernt > 0', !/0 gelernt/.test(stats), stats.trim());", "  const stats = doc.getElementById('stats').textContent;`n  const nums = [...doc.querySelectorAll('#stats b')].map(b => Number(b.textContent));`n  eq('Zähler: vier Werte', nums.length === 4, JSON.stringify(nums));`n  eq('Zähler: gelernt = 20', nums[2] === 20, JSON.stringify(nums));`n  eq('Zähler: neu = 43', nums[1] === 43, JSON.stringify(nums));")
[IO.File]::WriteAllText($p, $t, (New-Object Text.UTF8Encoding $false))
node test_sched.js | Select-Object -Last 6
