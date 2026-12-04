'use strict';
// v4 Soft Cream (#88 · 5 ธ.ค. 2026): ใช้สี Primary/Secondary ที่บอสตั้งในหน้า Alpha (/alpha-colors.js · localStorage alpha.colors)
// แปลง token ของ Alpha เป็นชื่อ token ของแอปนี้ แล้วใส่ที่ <html> (ทับสีจาก theme.js) · โหมดสว่าง/มืดยังตาม theme.js (คลาส is-dark)
(function () {
  const AC = window.AlphaColors;
  if (!AC || !AC.tokens) return;
  const root = document.documentElement;
  root.classList.add('v4');
  function apply() {
    const dark = root.classList.contains('is-dark'), v = AC.tokens(dark);
    const map = {
      '--bg': v['--bg'], '--home-bg': v['--bg'], '--canvas': v['--bg'],
      '--surface': v['--card-solid'], '--surface-2': v['--well'], '--card': v['--card'], '--glass-line': v['--glass-line'],
      '--text': v['--ink'], '--muted': v['--dim'], '--border': v['--line'], '--hairline': v['--line'], '--ring': dark ? 'rgba(243,236,226,.22)' : 'rgba(42,36,30,.2)',
      '--accent': v['--pri'], '--on-accent': v['--on-pri'], '--ink': v['--brand'], '--title': v['--ink'],
      '--accent-soft': v['--sec-soft'], '--pastel': v['--ic-a'], '--on-pastel': v['--ink'],
      '--sec': v['--sec'], '--sec-ink': v['--sec-ink'], '--sec-soft': v['--sec-soft'],
      '--ic-a': v['--ic-a'], '--ic-b': v['--ic-b'], '--ic-c': v['--ic-c'], '--ic-d': v['--ic-d'],
      '--shadow': v['--shadow'], '--nav-bg': v['--tab-bg'], '--nav-ic': v['--dim'],
      '--vi': v['--pri'], '--pk': v['--pri'], '--halo': 'transparent', '--aura1': 'transparent', '--aura2': 'transparent', '--aura3': 'transparent',
    };
    for (const k in map) root.style.setProperty(k, map[k]);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = v['--bg']; });
  }
  apply();
  // theme.js / alpha-theme.js สลับโหมดหรือใส่สีของตัวเองใหม่ → ใส่สี v4 ทับอีกรอบ
  let busy = false;
  new MutationObserver(() => { if (busy) return; busy = true; apply(); busy = false; })
    .observe(root, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-alpha-mode'] });
  addEventListener('storage', (e) => { if (e.key === 'alpha.colors') apply(); });
})();
