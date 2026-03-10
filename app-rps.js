const KEY_USERS = "rps_users_v1";
const KEY_DEPTS = "rps_depts_v1";
const KEY_LOGS  = "rps_login_logs_v1";

const ADMIN_PASS = "Rps_2026";

const EMAIL_NOTIFY_TO = "pymes4g@gmail.com,cesar@redphoneservices.es";

const DEFAULT_DEPTS = [
  { id: "tienda", name: "Tienda", icon: "🛒", order: 10, enabled: true, allowedProfiles: ["Técnico","Responsable Tienda","Gerencia"] },
  { id: "admin",  name: "Administración", icon: "📊", order: 20, enabled: true, allowedProfiles: ["Gerencia","Líder – Responsable"] },
  { id: "ger",    name: "Gerencia", icon: "👔", order: 30, enabled: true, allowedProfiles: ["Gerencia"] },
  { id: "resp",   name: "Responsables", icon: "⭐", order: 40, enabled: true, allowedProfiles: ["Gerencia","Líder – Responsable"] },
  { id: "bec",    name: "Dpto Becarios", icon: "🎓", order: 50, enabled: true, allowedProfiles: ["Gerencia","Líder – Responsable"] },
  { id: "damdaw", name: "DAM – DAW", icon: "💻", order: 60, enabled: true, allowedProfiles: ["Becario DAM","Becario Web","Líder – Responsable","Gerencia"] },
  { id: "smrasir",name: "SMR - ASIR", icon: "🖥", order: 70, enabled: true, allowedProfiles: ["Becario DAM","Líder – Responsable","Gerencia"] },
];

const PROFILES = [
  "Becario DAM",
  "Becario Web",
  "Líder – Responsable",
  "Técnico",
  "Responsable Tienda",
  "Gerencia",
  "Responsable Web" // requerido para crear departamentos según documento
];

function uid(prefix="id"){
  return prefix + "_" + Math.random().toString(16).slice(2) + "_" + Date.now().toString(16);
}

function loadJSON(key, fallback){
  try{
    const raw = localStorage.getItem(key);
    if(!raw) return structuredClone(fallback);
    const data = JSON.parse(raw);
    return data;
  }catch{
    return structuredClone(fallback);
  }
}

function saveJSON(key, data){
  localStorage.setItem(key, JSON.stringify(data));
}

function clampInt(n){
  n = parseInt(n,10);
  return Number.isFinite(n) ? Math.max(0,n) : 0;
}

function esc(s){
  return String(s ?? "")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#039;");
}

function norm(s){ return String(s ?? "").trim().toLowerCase(); }

function getUsers(){
  const users = loadJSON(KEY_USERS, []);
  return Array.isArray(users) ? users : [];
}

function setUsers(users){
  saveJSON(KEY_USERS, users);
}

function getDepts(){
  const depts = loadJSON(KEY_DEPTS, DEFAULT_DEPTS);
  if(!Array.isArray(depts) || !depts.length){
    saveJSON(KEY_DEPTS, DEFAULT_DEPTS);
    return structuredClone(DEFAULT_DEPTS);
  }
  return depts;
}

function setDepts(depts){
  saveJSON(KEY_DEPTS, depts);
}

function getSession(){
  return loadJSON("rps_session_v1", { userId: "", profile: "" });
}
function setSession(sess){
  saveJSON("rps_session_v1", sess);
}

async function getPublicIP(){
  try{
    const r = await fetch("https://api.ipify.org?format=json", { cache: "no-store" });
    const j = await r.json();
    return j?.ip || "";
  }catch{
    return "";
  }
}

async function getGeo(){
  // Solo si el usuario acepta permisos del navegador
  return new Promise((resolve)=>{
    if(!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos)=> resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }),
      ()=> resolve(null),
      { enableHighAccuracy:false, timeout: 2000, maximumAge: 3600_000 }
    );
  });
}

async function logAccess({ page, userId, profile, note }){
  const ip = await getPublicIP();
  const geo = await getGeo();

  const entry = {
    id: uid("log"),
    ts: new Date().toISOString(),
    page,
    userId,
    profile,
    ip,
    geo,
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    screen: `${window.screen?.width || ""}x${window.screen?.height || ""}`,
    note: note || ""
  };

  const logs = loadJSON(KEY_LOGS, []);
  logs.push(entry);
  saveJSON(KEY_LOGS, logs);
}

function canManageDepts(profile){
  return profile === "Gerencia" || profile === "Responsable Web";
}

function canSeeAllDepts(profile){
  return profile === "Gerencia";
}

function deptsForProfile(profile){
  const depts = getDepts().filter(d=>d.enabled !== false);
  if(canSeeAllDepts(profile)) return depts;
  return depts.filter(d => Array.isArray(d.allowedProfiles) && d.allowedProfiles.includes(profile));
}

function openMailNotifyNewUser(user){
  const subject = encodeURIComponent("Nuevo usuario dado de alta (Red Phone Services)");
  const body = encodeURIComponent(
`Se ha dado de alta un nuevo usuario en la plataforma interna.

- Nombre: ${user.firstName} ${user.lastName}
- Perfil: ${user.profile}
- Departamento: ${user.department}
- Responsable/Jefe: ${user.managerName || "—"}
- Estado: ${user.status}

(Nota: notificación generada desde portal interno)`
  );

  // mailto (sin backend)
  window.location.href = `mailto:${EMAIL_NOTIFY_TO}?subject=${subject}&body=${body}`;
}