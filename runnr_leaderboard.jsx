
import { useState, useEffect, useCallback } from "react";

// ─── GOOGLE SHEETS CONFIG ────────────────────────────────────────────────────
// HOW TO CONNECT YOUR GOOGLE SHEET:
// 1. Open your Google Sheet
// 2. File → Share → Publish to web → Select "Comma-separated values (.csv)"
// 3. Copy the URL and paste it as SHEET_CSV_URL below
// 4. Your sheet should have columns: Name, Videos Submitted, Videos Approved, Orders
//    (Row 1 = headers, Row 2+ = creator data)
//
// Example URL format:
// https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/export?format=csv&gid=0

const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1D7f1pxTCDpmdnLK3vcuRo2s13BiCLJos13838XSXRbk/export?format=csv&gid=0";

// ─── POINTS & STATUS ENGINE ───────────────────────────────────────────────────
// Point system:
// +10 per approved video
// +2  per order/sale
// +25 bonus if 20+ approved videos in a month
const calcPoints = (approved, orders) => {
  const videoPoints = approved * 10;
  const orderPoints = orders * 2;
  const bonus = approved >= 20 ? 25 : 0;
  return videoPoints + orderPoints + bonus;
};

// Status tiers (adjusted for new point scale):
// Starter   0 –  99 pts
// Active  100 – 299 pts
// Elite   300 – 599 pts
// Legend  600+  pts
const getStatus = (pts) => {
  if (pts >= 600) return { label: "Legend",  emoji: "👑", color: "#f59e0b", next: null,     nextPts: null };
  if (pts >= 300) return { label: "Elite",   emoji: "⭐", color: "#a78bfa", next: "Legend", nextPts: 600  };
  if (pts >= 100) return { label: "Active",  emoji: "🔥", color: "#34d399", next: "Elite",  nextPts: 300  };
  return              { label: "Starter",    emoji: "🚀", color: "#94a3b8", next: "Active", nextPts: 100  };
};

const RANK_MEDAL = ["🥇","🥈","🥉"];

// ─── PARSE CSV ────────────────────────────────────────────────────────────────
function parseCSV(text) {
  const lines = text.trim().split("\n").filter(Boolean);
  if (lines.length < 2) return [];
  // skip header row
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map(c => c.replace(/"/g, "").trim());
    const name     = cols[0] || "Unknown";
    const submitted = parseInt(cols[1]) || 0;
    const approved  = parseInt(cols[2]) || 0;
    const orders    = parseInt(cols[3]) || 0;
    const points    = calcPoints(approved, orders);
    return { name, submitted, approved, orders, points };
  }).filter(c => c.name && c.name !== "Unknown");
}

// ─── DEMO DATA (shown when sheet not connected / CORS blocked) ────────────────
const DEMO_DATA = [
  { name: "Mason Shrewsbury", submitted: 2,  approved: 2,  orders: 42, points: calcPoints(2,  42) },
  { name: "Tim Kudlinski",    submitted: 8,  approved: 8,  orders: 31, points: calcPoints(8,  31) },
  { name: "Cole Schwartz",    submitted: 15, approved: 15, orders: 22, points: calcPoints(15, 22) },
  { name: "Nathan Rednowers", submitted: 1,  approved: 1,  orders: 20, points: calcPoints(1,  20) },
  { name: "KC Andrews",       submitted: 98, approved: 98, orders: 13, points: calcPoints(98, 13) },
  { name: "Caleb McDaniel",   submitted: 0,  approved: 0,  orders: 17, points: calcPoints(0,  17) },
  { name: "Nick Siebecker",   submitted: 4,  approved: 4,  orders: 11, points: calcPoints(4,  11) },
  { name: "Lee James",        submitted: 9,  approved: 9,  orders:  8, points: calcPoints(9,   8) },
  { name: "Caleb Auriemma",   submitted: 9,  approved: 9,  orders:  6, points: calcPoints(9,   6) },
  { name: "David Gees",       submitted: 2,  approved: 2,  orders:  5, points: calcPoints(2,   5) },
];

// ─── STYLES ───────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --black:  #0a0a0a;
    --dark:   #111118;
    --card:   #16161f;
    --border: rgba(124,58,237,0.18);
    --purple: #7c3aed;
    --purple-lt: #a78bfa;
    --purple-bg: rgba(124,58,237,0.08);
    --white:  #ffffff;
    --sub:    rgba(255,255,255,0.42);
    --gold:   #f59e0b;
    --green:  #34d399;
    --red:    #f87171;
  }

  body { background: var(--black); color: var(--white); font-family: 'DM Sans', sans-serif; min-height: 100vh; }

  .app { max-width: 700px; margin: 0 auto; padding: 0 16px 40px; }

  /* ── HEADER ── */
  .header { padding: 20px 0 0; display: flex; align-items: center; justify-content: space-between; }
  .logo { font-family: 'Bebas Neue', cursive; font-size: 24px; letter-spacing: 3px; color: var(--white); }
  .logo em { color: var(--purple-lt); font-style: normal; }
  .live-badge { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--sub); }
  .live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--green); animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }

  /* ── NAV ── */
  .nav { display: flex; gap: 4px; padding: 12px 0 20px; overflow-x: auto; scrollbar-width: none; }
  .nav::-webkit-scrollbar { display: none; }
  .nav-btn { background: var(--card); border: 1px solid var(--border); color: var(--sub); font-family: 'DM Sans', sans-serif; font-size: 12px; font-weight: 500; padding: 7px 14px; border-radius: 20px; cursor: pointer; white-space: nowrap; transition: all .18s; }
  .nav-btn:hover { color: var(--white); border-color: var(--purple); }
  .nav-btn.active { background: var(--purple); border-color: var(--purple); color: var(--white); }

  /* ── CREATOR SELECTOR ── */
  .creator-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; }
  .creator-select { flex: 1; background: var(--card); border: 1px solid var(--border); color: var(--white); font-family: 'DM Sans', sans-serif; font-size: 13px; padding: 10px 14px; border-radius: 10px; outline: none; cursor: pointer; }
  .creator-select:focus { border-color: var(--purple); }
  .refresh-btn { background: var(--card); border: 1px solid var(--border); color: var(--sub); font-size: 16px; width: 38px; height: 38px; border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all .18s; }
  .refresh-btn:hover { border-color: var(--purple); color: var(--white); }
  .refresh-btn.spinning { animation: spin .6s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ── CARDS ── */
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 12px; }
  .card-label { font-size: 10px; text-transform: uppercase; letter-spacing: 2px; color: var(--sub); margin-bottom: 4px; }

  /* ── DASHBOARD ── */
  .dash-hero { background: linear-gradient(135deg, #0e0e1a 0%, #1a0e2e 100%); border: 1px solid var(--border); border-radius: 16px; padding: 24px; margin-bottom: 12px; position: relative; overflow: hidden; }
  .dash-hero::after { content:''; position:absolute; top:-40px; right:-40px; width:180px; height:180px; border-radius:50%; border:1px solid rgba(167,139,250,0.1); pointer-events:none; }
  .dash-name { font-family:'Bebas Neue',cursive; font-size: 34px; letter-spacing: 2px; line-height:1; color: var(--white); margin-bottom: 2px; }
  .dash-status { display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:500; padding:3px 10px; border-radius:20px; margin-bottom:16px; }
  .dash-rank { font-family:'Bebas Neue',cursive; font-size:60px; letter-spacing:-1px; line-height:1; color:var(--purple-lt); }
  .dash-rank-lbl { font-size:10px; text-transform:uppercase; letter-spacing:2px; color:var(--sub); margin-top:-4px; }
  .dash-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:1px; background:rgba(255,255,255,0.06); border-radius:10px; overflow:hidden; margin-top:16px; }
  .dash-stat { background:rgba(255,255,255,0.03); padding:12px 14px; }
  .dash-stat-lbl { font-size:9px; text-transform:uppercase; letter-spacing:1.5px; color:rgba(255,255,255,0.35); margin-bottom:3px; }
  .dash-stat-val { font-family:'Bebas Neue',cursive; font-size:22px; letter-spacing:1px; color:var(--white); line-height:1; }
  .pts-card { display:flex; align-items:center; justify-content:space-between; }
  .pts-big { font-family:'Bebas Neue',cursive; font-size:48px; letter-spacing:1px; color:var(--purple-lt); line-height:1; }
  .pts-lbl { font-size:10px; text-transform:uppercase; letter-spacing:2px; color:var(--sub); }

  /* ── LEADERBOARD ── */
  .lb-row { display:flex; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid rgba(255,255,255,0.06); }
  .lb-row:last-child { border-bottom:none; }
  .lb-rank-num { font-family:'Bebas Neue',cursive; font-size:22px; letter-spacing:1px; min-width:32px; text-align:center; }
  .lb-avatar { width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-family:'Bebas Neue',cursive; font-size:16px; letter-spacing:1px; flex-shrink:0; }
  .lb-name { font-size:14px; font-weight:500; flex:1; }
  .lb-pts-col { text-align:right; }
  .lb-pts-val { font-family:'Bebas Neue',cursive; font-size:18px; letter-spacing:1px; }
  .lb-status-tag { font-size:10px; color:var(--sub); margin-top:1px; }
  .lb-highlight { background:var(--purple-bg); border-radius:10px; padding:0 12px; margin:0 -12px; }

  /* ── POINTS PAGE ── */
  .pts-rule { display:flex; align-items:center; gap:14px; padding:14px 0; border-bottom:1px solid rgba(255,255,255,0.06); }
  .pts-rule:last-child { border-bottom:none; }
  .pts-icon { font-size:24px; width:40px; text-align:center; flex-shrink:0; }
  .pts-rule-title { font-size:13px; font-weight:500; }
  .pts-rule-sub { font-size:11px; color:var(--sub); margin-top:2px; }
  .pts-rule-val { margin-left:auto; font-family:'Bebas Neue',cursive; font-size:20px; color:var(--purple-lt); white-space:nowrap; }

  /* ── REWARDS PAGE ── */
  .reward-row { display:flex; align-items:center; gap:14px; padding:14px 0; border-bottom:1px solid rgba(255,255,255,0.06); }
  .reward-row:last-child { border-bottom:none; }
  .reward-medal { font-size:28px; width:40px; text-align:center; flex-shrink:0; }
  .reward-title { font-size:13px; font-weight:500; flex:1; }
  .reward-amt { font-family:'Bebas Neue',cursive; font-size:26px; color:var(--gold); }

  /* ── PROGRESS PAGE ── */
  .prog-from-to { display:flex; align-items:center; justify-content:space-between; margin-bottom:20px; }
  .prog-status-box { text-align:center; }
  .prog-status-emoji { font-size:32px; }
  .prog-status-label { font-size:12px; font-weight:500; margin-top:4px; }
  .prog-arrow { font-size:20px; color:var(--sub); }
  .prog-track { height:12px; background:rgba(255,255,255,0.08); border-radius:10px; overflow:hidden; margin:14px 0 8px; }
  .prog-fill { height:100%; background:linear-gradient(90deg, var(--purple) 0%, var(--purple-lt) 100%); border-radius:10px; transition:width 1s cubic-bezier(.4,0,.2,1); }
  .prog-labels { display:flex; justify-content:space-between; font-size:11px; color:var(--sub); }
  .prog-pct { font-family:'Bebas Neue',cursive; font-size:32px; color:var(--purple-lt); text-align:center; margin-top:12px; }

  /* ── STATUS TIERS ── */
  .tiers { display:grid; grid-template-columns:repeat(2,1fr); gap:8px; margin-top:12px; }
  .tier { background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:12px; }
  .tier-name { font-size:12px; font-weight:500; }
  .tier-range { font-size:10px; color:var(--sub); margin-top:2px; }

  /* ── SHEET SETUP BANNER ── */
  .setup-banner { background:rgba(124,58,237,0.08); border:1px dashed rgba(124,58,237,0.35); border-radius:12px; padding:16px; margin-bottom:16px; font-size:12px; line-height:1.7; color:rgba(255,255,255,0.7); }
  .setup-banner strong { color:var(--purple-lt); }
  .setup-banner code { background:rgba(124,58,237,0.15); padding:2px 6px; border-radius:4px; font-size:11px; color:var(--purple-lt); }

  /* ── MISC ── */
  .section-title { font-family:'Bebas Neue',cursive; font-size:22px; letter-spacing:1.5px; color:var(--white); margin-bottom:16px; }
  .empty { text-align:center; color:var(--sub); font-size:13px; padding:40px 0; }
  .data-source { font-size:10px; color:rgba(255,255,255,0.2); text-align:center; margin-top:16px; letter-spacing:.5px; }
`;

// ─── AVATAR COLOR PALETTE ─────────────────────────────────────────────────────
const AVATAR_COLORS = [
  ["#7c3aed","#a78bfa"],["#0d9488","#5eead4"],["#b45309","#fcd34d"],
  ["#be185d","#f9a8d4"],["#1d4ed8","#93c5fd"],["#047857","#6ee7b7"],
];
const avatarColor = (name) => AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
const initials    = (name) => name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function RUNNRLeaderboard() {
  const [view,      setView]      = useState("dashboard");
  const [creators,  setCreators]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [spinning,  setSpinning]  = useState(false);
  const [selected,  setSelected]  = useState(0);
  const [usingDemo, setUsingDemo] = useState(false);
  const [lastSync,  setLastSync]  = useState(null);

  const loadData = useCallback(async () => {
    setSpinning(true);
    try {
      const res  = await fetch(SHEET_CSV_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const text = await res.text();
      const data = parseCSV(text);
      if (data.length === 0) throw new Error("no rows");
      const sorted = [...data].sort((a,b) => b.points - a.points);
      setCreators(sorted);
      setUsingDemo(false);
    } catch {
      // Fall back to demo data
      const sorted = [...DEMO_DATA].sort((a,b) => b.points - a.points);
      setCreators(sorted);
      setUsingDemo(true);
    } finally {
      setLoading(false);
      setSpinning(false);
      setLastSync(new Date().toLocaleTimeString());
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const t = setInterval(loadData, 60000);
    return () => clearInterval(t);
  }, [loadData]);

  const creator = creators[selected] || null;
  const rank    = selected + 1;

  if (loading) return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",flexDirection:"column",gap:12}}>
      <div style={{fontFamily:"'Bebas Neue',cursive",fontSize:32,letterSpacing:3,color:"#a78bfa"}}>RUNNR</div>
      <div style={{fontSize:12,color:"rgba(255,255,255,0.4)"}}>Loading creator data…</div>
    </div>
  );

  return (
    <>
      <style>{css}</style>
      <div className="app">
        {/* HEADER */}
        <div className="header">
          <div className="logo">RUNN<em>R</em> <span style={{fontSize:14,letterSpacing:1,color:"rgba(255,255,255,0.4)",fontFamily:"'DM Sans',sans-serif",fontWeight:400}}>Creator Hub</span></div>
          <div className="live-badge">
            <div className="live-dot" />
            {lastSync ? `Synced ${lastSync}` : "Live"}
          </div>
        </div>

        {/* NAV */}
        <div className="nav">
          {[
            {id:"dashboard",  label:"👤 Dashboard"},
            {id:"leaderboard",label:"🏆 Leaderboard"},
            {id:"points",     label:"⭐ Points"},
            {id:"rewards",    label:"🎁 Rewards"},
            {id:"progress",   label:"📈 Progress"},
            {id:"setup",      label:"⚙️ Setup"},
          ].map(n => (
            <button key={n.id} className={`nav-btn${view===n.id?" active":""}`} onClick={()=>setView(n.id)}>
              {n.label}
            </button>
          ))}
        </div>

        {/* CREATOR SELECTOR */}
        {view !== "leaderboard" && view !== "points" && view !== "rewards" && view !== "setup" && (
          <div className="creator-bar">
            <select className="creator-select" value={selected} onChange={e=>setSelected(+e.target.value)}>
              {creators.map((c,i) => (
                <option key={i} value={i}>{c.name}</option>
              ))}
            </select>
            <button className={`refresh-btn${spinning?" spinning":""}`} onClick={loadData} title="Refresh data">↻</button>
          </div>
        )}

        {/* ─── DASHBOARD ─── */}
        {view === "dashboard" && creator && (() => {
          const st  = getStatus(creator.points);
          const [bg1, bg2] = avatarColor(creator.name);
          return (
            <>
              <div className="dash-hero">
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between"}}>
                  <div>
                    <div className="card-label">Creator</div>
                    <div className="dash-name">{creator.name}</div>
                    <div className="dash-status" style={{background:`${st.color}18`,color:st.color}}>
                      {st.emoji} {st.label}
                    </div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div className="card-label">Leaderboard</div>
                    <div className="dash-rank">#{rank}</div>
                    <div className="dash-rank-lbl">Overall rank</div>
                  </div>
                </div>
                <div className="dash-stats">
                  <div className="dash-stat">
                    <div className="dash-stat-lbl">Videos Submitted</div>
                    <div className="dash-stat-val">{creator.submitted}</div>
                  </div>
                  <div className="dash-stat">
                    <div className="dash-stat-lbl">Videos Approved</div>
                    <div className="dash-stat-val">{creator.approved}</div>
                  </div>
                  <div className="dash-stat">
                    <div className="dash-stat-lbl">Orders</div>
                    <div className="dash-stat-val">{creator.orders}</div>
                  </div>
                </div>
              </div>

              <div className="card pts-card">
                <div>
                  <div className="pts-lbl">Total points</div>
                  <div className="pts-big">{creator.points.toLocaleString()}</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:32}}>{st.emoji}</div>
                  <div style={{fontSize:12,fontWeight:600,color:st.color,marginTop:4}}>{st.label}</div>
                </div>
              </div>

              <div className="card">
                <div className="card-label" style={{marginBottom:10}}>Points breakdown</div>
                {[
                  {label:"Approved videos", val:`${creator.approved} × 10`, pts:creator.approved*10, icon:"🎥"},
                  {label:"Orders generated", val:`${creator.orders} × 2`,   pts:creator.orders*2,    icon:"🛒"},
                  ...(creator.approved>=20?[{label:"20+ videos bonus",val:"+25 pts",pts:25,icon:"🔥"}]:[]),
                ].map((r,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"9px 0",borderBottom:i<(creator.approved>=20?2:1)?"1px solid rgba(255,255,255,0.06)":"none",fontSize:12}}>
                    <span>{r.icon} {r.label}</span>
                    <span style={{color:"rgba(255,255,255,0.45)",fontSize:11}}>{r.val}</span>
                    <span style={{fontFamily:"'Bebas Neue',cursive",fontSize:16,color:"#a78bfa"}}>+{r.pts}</span>
                  </div>
                ))}
              </div>
            </>
          );
        })()}

        {/* ─── LEADERBOARD ─── */}
        {view === "leaderboard" && (
          <>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
              <div className="section-title">🏆 Leaderboard</div>
              <button className={`refresh-btn${spinning?" spinning":""}`} onClick={loadData} title="Refresh">↻</button>
            </div>
            <div className="card">
              {creators.map((c,i) => {
                const st = getStatus(c.points);
                const [bg1, bg2] = avatarColor(c.name);
                const isTop3 = i < 3;
                return (
                  <div key={i} className={`lb-row${i===selected?" lb-highlight":""}`}
                    style={{cursor:"pointer"}} onClick={()=>{setSelected(i);setView("dashboard");}}>
                    <div className="lb-rank-num" style={{color:i===0?"#f59e0b":i===1?"#9ca3af":i===2?"#cd7c41":"rgba(255,255,255,0.35)"}}>
                      {i < 3 ? RANK_MEDAL[i] : `${i+1}`}
                    </div>
                    <div className="lb-avatar" style={{background:`linear-gradient(135deg,${bg1},${bg2})`}}>
                      {initials(c.name)}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div className="lb-name" style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.name}</div>
                      <div className="lb-status-tag" style={{color:st.color}}>{st.emoji} {st.label}</div>
                    </div>
                    <div className="lb-pts-col">
                      <div className="lb-pts-val" style={{color:i===0?"#f59e0b":"rgba(255,255,255,0.85)"}}>{c.points.toLocaleString()}</div>
                      <div style={{fontSize:10,color:"rgba(255,255,255,0.28)"}}>pts</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ─── POINTS ─── */}
        {view === "points" && (
          <>
            <div className="section-title">⭐ Point System</div>
            <div className="card">
              {[
                {icon:"🎥",title:"Approved Video",         sub:"Every video that gets approved",              val:"+10 pts"},
                {icon:"🛒",title:"Every Sale / Order",     sub:"Each order generated from your content",      val:"+2 pts"},
                {icon:"🔥",title:"20+ Approved Videos/mo", sub:"Bonus for hitting the monthly volume target", val:"+25 pts"},
              ].map((r,i)=>(
                <div key={i} className="pts-rule">
                  <div className="pts-icon">{r.icon}</div>
                  <div>
                    <div className="pts-rule-title">{r.title}</div>
                    <div className="pts-rule-sub">{r.sub}</div>
                  </div>
                  <div className="pts-rule-val">{r.val}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{marginTop:4}}>
              <div className="card-label" style={{marginBottom:12}}>Status Tiers</div>
              <div className="tiers">
                {[
                  {emoji:"🚀",name:"Starter", range:"0 – 99 pts",    color:"#94a3b8"},
                  {emoji:"🔥",name:"Active",  range:"100 – 299 pts",  color:"#34d399"},
                  {emoji:"⭐",name:"Elite",   range:"300 – 599 pts",  color:"#a78bfa"},
                  {emoji:"👑",name:"Legend",  range:"600+ pts",       color:"#f59e0b"},
                ].map((t,i)=>(
                  <div key={i} className="tier" style={{borderColor:`${t.color}28`,background:`${t.color}08`}}>
                    <div style={{fontSize:22,marginBottom:4}}>{t.emoji}</div>
                    <div className="tier-name" style={{color:t.color}}>{t.name}</div>
                    <div className="tier-range">{t.range}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ─── REWARDS ─── */}
        {view === "rewards" && (
          <>
            <div className="section-title">🎁 Monthly Rewards</div>
            <div className="card">
              {[
                {medal:"🥇",title:"1st Place",     amt:"$150"},
                {medal:"🥈",title:"2nd Place",     amt:"$75"},
                {medal:"🥉",title:"3rd Place",     amt:"$50"},
                {medal:"🚀",title:"Most Improved", amt:"$25"},
              ].map((r,i)=>(
                <div key={i} className="reward-row">
                  <div className="reward-medal">{r.medal}</div>
                  <div className="reward-title">{r.title}</div>
                  <div className="reward-amt">{r.amt}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{marginTop:4,textAlign:"center",padding:"20px"}}>
              <div style={{fontSize:28,marginBottom:8}}>🏆</div>
              <div style={{fontSize:13,color:"rgba(255,255,255,0.6)",lineHeight:1.7}}>
                Leaderboard resets on the <strong style={{color:"#a78bfa"}}>1st of every month</strong>.<br/>
                Winners are announced in the <strong style={{color:"#a78bfa"}}>RUNNR Discord</strong>.
              </div>
            </div>
          </>
        )}

        {/* ─── PROGRESS ─── */}
        {view === "progress" && creator && (() => {
          const st   = getStatus(creator.points);
          const prev = [null, {label:"Starter",emoji:"🚀",color:"#94a3b8"}, {label:"Active",emoji:"🔥",color:"#34d399"}, {label:"Elite",emoji:"⭐",color:"#a78bfa"}];
          const prevSt = prev[["Starter","Active","Elite","Legend"].indexOf(st.label)];
          const fromPts = prevSt ? {Starter:0,Active:100,Elite:300,Legend:600}[st.label] : 0;
          const toPts   = st.nextPts || creator.points;
          const pct     = st.next ? Math.min(100, Math.round(((creator.points - fromPts)/(toPts - fromPts))*100)) : 100;
          const remaining = st.next ? Math.max(0, toPts - creator.points) : 0;
          return (
            <>
              <div className="section-title">📈 My Progress</div>
              <div className="card">
                <div className="card-label" style={{marginBottom:12}}>Status journey</div>
                <div className="prog-from-to">
                  <div className="prog-status-box">
                    <div className="prog-status-emoji">{(() => {const s=getStatus(creator.points);return s.emoji})()}</div>
                    <div className="prog-status-label" style={{color:getStatus(creator.points).color}}>{getStatus(creator.points).label}</div>
                    <div style={{fontSize:10,color:"rgba(255,255,255,0.35)",marginTop:2}}>Current</div>
                  </div>
                  <div className="prog-arrow">{st.next ? "→" : "✓"}</div>
                  <div className="prog-status-box">
                    {st.next ? (
                      <>
                        <div className="prog-status-emoji">{getStatus(st.nextPts||9999).emoji}</div>
                        <div className="prog-status-label" style={{color:"rgba(255,255,255,0.5)"}}>{st.next}</div>
                        <div style={{fontSize:10,color:"rgba(255,255,255,0.35)",marginTop:2}}>Next</div>
                      </>
                    ) : (
                      <>
                        <div className="prog-status-emoji">👑</div>
                        <div className="prog-status-label" style={{color:"#f59e0b"}}>Legend</div>
                        <div style={{fontSize:10,color:"rgba(255,255,255,0.35)",marginTop:2}}>Max rank!</div>
                      </>
                    )}
                  </div>
                </div>
                <div className="prog-track">
                  <div className="prog-fill" style={{width:`${pct}%`}} />
                </div>
                <div className="prog-labels">
                  <span>{fromPts.toLocaleString()} pts</span>
                  <span>{(toPts).toLocaleString()} pts</span>
                </div>
                <div className="prog-pct">{pct}%</div>
                {st.next && (
                  <div style={{textAlign:"center",fontSize:12,color:"rgba(255,255,255,0.45)",marginTop:8}}>
                    <strong style={{color:"#a78bfa"}}>{remaining.toLocaleString()} points</strong> until {st.next}
                  </div>
                )}
                {!st.next && (
                  <div style={{textAlign:"center",fontSize:12,color:"#f59e0b",marginTop:8,fontWeight:500}}>
                    👑 You've reached the highest rank!
                  </div>
                )}
              </div>
              <div className="card">
                <div className="card-label" style={{marginBottom:10}}>How to gain points faster</div>
                {[
                  `Get more videos approved — each one earns +10 pts`,
                  `Drive more sales — each order earns +2 pts`,
                  remaining > 0 ? `You need ${remaining.toLocaleString()} more pts for ${st.next}` : "You're at the top tier!",
                  creator.approved < 20 ? `Get ${20-creator.approved} more approved videos this month for a +25 bonus` : "✓ 20-video monthly bonus already earned",
                ].map((tip,i)=>(
                  <div key={i} style={{fontSize:12,color:"rgba(255,255,255,0.6)",padding:"7px 0",borderBottom:i<3?"1px solid rgba(255,255,255,0.06)":"none",display:"flex",gap:8,alignItems:"flex-start"}}>
                    <span style={{color:"#7c3aed",flexShrink:0}}>→</span>{tip}
                  </div>
                ))}
              </div>
            </>
          );
        })()}

        {/* ─── SETUP ─── */}
        {view === "setup" && (
          <>
            <div className="section-title">⚙️ Connect Google Sheets</div>
            {usingDemo && (
              <div className="setup-banner">
                <strong>Currently showing demo data.</strong> Connect your Google Sheet to see live creator stats.
              </div>
            )}
            <div className="card">
              <div className="card-label" style={{marginBottom:12}}>Step-by-step setup</div>
              {[
                {n:"1", title:"Format your Google Sheet", body:<>Row 1 = headers: <code>Name, Videos Submitted, Videos Approved, Orders</code><br/>Row 2+ = one creator per row</>},
                {n:"2", title:"Publish your sheet as CSV", body:<>In Google Sheets: <strong>File → Share → Publish to web</strong><br/>Select: <code>Entire Document</code> and <code>Comma-separated values (.csv)</code><br/>Click <strong>Publish</strong> and copy the URL</>},
                {n:"3", title:"Paste your URL", body:<>In the code, find <code>SHEET_CSV_URL</code> near the top and replace it with your published CSV URL.</>},
                {n:"4", title:"Data refreshes automatically", body:<>The dashboard pulls live data every 60 seconds. Hit ↻ to refresh manually.</>},
              ].map((s,i)=>(
                <div key={i} style={{display:"flex",gap:12,padding:"12px 0",borderBottom:i<3?"1px solid rgba(255,255,255,0.06)":"none",alignItems:"flex-start"}}>
                  <div style={{width:24,height:24,borderRadius:"50%",background:"rgba(124,58,237,0.2)",color:"#a78bfa",fontSize:11,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:1}}>{s.n}</div>
                  <div>
                    <div style={{fontSize:13,fontWeight:500,marginBottom:4}}>{s.title}</div>
                    <div style={{fontSize:12,color:"rgba(255,255,255,0.5)",lineHeight:1.7}}>{s.body}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card" style={{marginTop:4}}>
              <div className="card-label" style={{marginBottom:8}}>Current sheet URL</div>
              <div style={{fontSize:10,color:"rgba(124,58,237,0.8)",wordBreak:"break-all",lineHeight:1.6,background:"rgba(124,58,237,0.07)",padding:"10px 12px",borderRadius:8}}>
                {SHEET_CSV_URL}
              </div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.35)",marginTop:8}}>
                {usingDemo ? "⚠️ This URL is not returning valid creator data — check permissions and column format." : "✓ Connected and returning data."}
              </div>
            </div>
          </>
        )}

        <div className="data-source">
          {usingDemo ? "Demo data · Connect Google Sheets via ⚙️ Setup" : `Live data from Google Sheets · ${creators.length} creators`}
        </div>
      </div>
    </>
  );
}
