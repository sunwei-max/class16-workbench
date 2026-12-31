/* 若老师此前导入过数据（存本机），则用导入数据覆盖内置数据。
   注意：g16_data 由 mergeExam/importDataJson 写入时带走了当时的 meta.tt/boarders/weekendTt/sched，
   这些是「构建注入的配置」，必须始终以本次构建为准——否则换课表后，凡导入过考试的老用户
   仍会看到旧课表（旧 g16_data 里的 meta.tt 覆盖新构建注入值）。只从备份恢复考试相关字段。 */
try{const _imp=LS("g16_data",null);if(_imp&&_imp.exams&&_imp.meta&&_imp.meta.examOrder&&_imp.meta.examOrder.length){
  const _cfg={cls:DATA.meta.cls,date:DATA.meta.date,tt:DATA.meta.tt,boarders:DATA.meta.boarders,weekendTt:DATA.meta.weekendTt,sched:DATA.meta.sched,targets:DATA.meta.targets,duty:DATA.meta.duty};
  DATA=_imp;
  for(const k in _cfg){if(_cfg[k]!==undefined)DATA.meta[k]=_cfg[k];}
}}catch(e){}
const BUILD="b60d97e9";
const CLS="高三16班";                       /* 8班经 apply_class_tokens 自动改为 高三8班 */
/* 云端后台配置（由 build_site.py 注入真实 url/anon/keys；enabled=false 或未配 url/anon 时完全回退本地逻辑，不影响现有功能） */
const CLOUD={"enabled": true, "repo": "sunwei-max/class16-workbench-data", "branch": "main", "token": "~x000342690f074857335e0a5d2d19510e153b645c065241733e24615c245b020e3621000353095105", "obk": "gk26", "keys": {"seat16": "seat16", "seat8": "seat8", "sched": "sched", "tt8": "tt8", "tt16": "tt16"}};
let SCHED_WORK=null;                          /* 作息表云端覆盖（优先于 DATA.meta.sched） */
/* 16班网课考勤（腾讯会议实时出勤监控，app.workbuddy.host，按 sharecode 路由到 16班会议 4440247767；仅 16班显示，门控见 vRoll）。花名册在应用后端配置，前端不可改。 */
const EXT_APP_URL="https://aaa3364b1255991c1.app.workbuddy.host/?sharecode=F5L36PAPSJ";
const EXT_APP_NAME="网课考勤";
let SEAT_MODE="view", SEAT_SEL=null, SEAT_WORK=null;   /* view=浏览 edit=手动调整；SEAT_WORK=工作版座位 */
const _seatKey="g16_seat";                 /* localStorage 键（8班自动变 g8_seat）；去掉 BUILD 版本化——否则每次发版新 BUILD 都会让本地已发布座位失效、退回内置初始并被自动发布覆盖 */
/* 一次性迁移：旧版 g16_seat_<BUILD> 键里的座位迁入固定键，避免老用户升级后丢失已排座位 */
try{ if(!LS("g16_seat",null)){ for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i); if(k&&/^g16_seat_[A-Za-z0-9]+$/.test(k)){const o=LS(k,null); if(o&&o.rows&&o.front){LSset("g16_seat",o);break;} } } } }catch(e){}
const BZ=()=>(DATA.meta&&DATA.meta.boarders)||[];   /* 住校生名单（8班为空 → 不显示开关） */
let SEAT_BZ=false; try{SEAT_BZ=!!LS("g16_seat_bz",false);}catch(e){}  /* 住校生标记开关：偏好跨BUILD保留 */
let SEAT_MIRROR=false; try{SEAT_MIRROR=!!LS("g16_seat_mirror",false);}catch(e){}  /* 学生视角（讲台翻到上方）开关：偏好跨BUILD保留 */
function seatBzToggle(){
  SEAT_BZ=!SEAT_BZ; try{LSset("g16_seat_bz",SEAT_BZ);}catch(e){}
  toast(SEAT_BZ?`🏠 已标记 ${BZ().length} 名住校生`:"已关闭住校生标记"); refresh();
}
/* 性别：数据源无性别字段，默认按姓名用字启发式推断（末字优先·姓名显式含"男"字直接判男），
   可点座位上的 ♀/♂ 标记手动纠正，纠正结果存本机随 BUILD 版本化保留 */
const _seatGKey="g16_seat_gender_"+BUILD;   /* 旧版本机性别键，仅用于一次性迁移；新版性别纠正已并入云同步的座位数据 SEAT_WORK.gender */
const _G_F="婷妍丽雪悦欣馨怡瑶萱蕊茹雯燕娇莉璐萌菲娜琪琳彤媛颖倩婕妮姗娥嫦娟妤妙虹彩蝶蔷兰荷萍芳琴珠翠霞翡影嫣竺婵苹茸霏鸥钰晶慧雅曼丹莹茉岚薇茜菁苑柔云露玫莲娉婧玟珏璇翎音韵琦玥珊涵梓雨思佳梦若诗婉艳玉瑾月童沐汐沁淇淳淼溶滢潇幂筱笙绮纯静敏绵姊".split("");
const _G_M="伟强磊浩宇杰凯昊睿博帆峰阳鹏龙涛斌超勇军明刚建国帅毅煜焱鑫焜钊铠靖雷霆彪岩松柏川泉源丰坤震东虎雄鸿瀚锴轩航锐锦恒钦政勋卓昂钧铎铮威志翔峻铭哲奕晋立炜烨烁熠灿炫喆程维昱辰逸昀泽瑞恺飞沛禹格玮邦灏豪亮".split("");
function genderGuess(nm){
  nm=String(nm==null?"":nm);
  if(!nm)return "?";
  /* 权威性别名单（8班：源新8班成绩表）优先于姓名用字启发式，避免「陈省男(女)」「石欣鑫(女)」等误判 */
  const _real=(DATA&&DATA.meta&&DATA.meta.gender);
  if(_real&&_real[nm])return _real[nm];
  if(/男/.test(nm))return "m";                              /* 姓名中显式含"男"字（如 陈省男）→ 男 */
  const last=nm.slice(-1), first=nm.charAt(0);
  if(_G_F.includes(last)||_G_F.includes(first))return "f";
  if(_G_M.includes(last)||_G_M.includes(first))return "m";
  for(const c of nm){ if(_G_F.includes(c))return "f"; }
  for(const c of nm){ if(_G_M.includes(c))return "m"; }
  return "?";
}
/* 性别纠正存入云同步的座位数据 SEAT_WORK.gender：点发布/自动同步即全班一致 */
function seatGenderMap(ensure){ if(!SEAT_WORK){ SEAT_WORK=cloneSeat(seatData()); } if(!SEAT_WORK.gender)SEAT_WORK.gender={}; if(ensure)saveSeatToLS(); return SEAT_WORK.gender; }
function genderOf(nm){ const m=SEAT_WORK&&SEAT_WORK.gender; return (m&&m[nm])?m[nm]:genderGuess(nm); }
function seatFlipGender(nm){
  if(PARENT)return;
  const cur=genderOf(nm), nx=cur==="m"?"f":"m";           /* ? → 默认先判女，再可反复切换 */
  seatGenderMap(true)[nm]=nx;
  toast((nx==="f"?"♀ 女生":"♂ 男生")+"："+nm+(cur==="?"?"（原未知）":"")); refresh();
}
/* ---- 性别批量补录：一次列出所有推断不出性别的学生，老师点选补全 ---- */
function unknownGenders(){
  const all=[...new Set(EXAMS().flatMap(e=>(DATA.exams[e]||{}).students||[]).map(s=>s.n))];
  return all.filter(n=>genderOf(n)==="?");
}
function openGenderModal(){
  if(PARENT)return;
  document.getElementById("genderModal").classList.add("show");
  renderGenderList();
}
function closeGenderModal(){document.getElementById("genderModal").classList.remove("show");}
function renderGenderList(){
  const box=document.getElementById("genderList");if(!box)return;
  const list=unknownGenders();
  if(!list.length){box.innerHTML='<div class="gender-empty">🎉 全部学生的性别都已确定，无需补录</div>';return;}
  box.innerHTML=list.map(n=>`<div class="gender-item" data-n="${esc(n)}">
    <span class="gn">${esc(n)}</span>
    <button class="gbtn f" onclick="setGender('${esc(n)}','f')">♀ 女</button>
    <button class="gbtn m" onclick="setGender('${esc(n)}','m')">♂ 男</button></div>`).join("");
}
function setGender(nm,g){
  if(PARENT)return;
  seatGenderMap(true)[nm]=g;                  /* 存入云同步座位数据，saveSeatToLS 已在 seatGenderMap(ensure=true) 内调用 */
  const item=[...document.querySelectorAll('.gender-item')].find(x=>x.dataset.n===nm);
  if(item){item.classList.add("done");item.querySelector('.gbtn.f').classList.toggle("on",g==="f");item.querySelector('.gbtn.m').classList.toggle("on",g==="m");}
  updateGenderBtn();
  /* 不整页 refresh，避免打断；座位表下次渲染/排座自动用新性别 */
}
function updateGenderBtn(){
  const b=document.getElementById("gBtnSeat");if(!b)return;
  const n=unknownGenders().length;
  b.textContent=n?`⚥ 补全性别(${n})`:"⚥ 性别已全";
  b.classList.toggle("ghost",n>0);
}
const PARENT=!!(window.__PARENT__);
/* ===== 家长通用链接：输入姓名即锁定本机，不能切换查他人 =====
   家长打开同一条通用链接，首次输入/点选孩子姓名后写入本机 localStorage（按班级前缀隔离）。
   锁定后 vProfile 不再渲染任何姓名输入框，go() 也把跳转拉回本人；刷新/重开仍保持绑定。
   页面内无任何解除入口——锁定了就是锁定了；只有清除浏览器数据或换设备才会重置。教师端不受影响。 */
const _PB_KEY="g16_pbind";
function allStudentNames(){return [...new Set(EXAMS().flatMap(e=>(DATA.exams[e]||{}).students||[]).map(s=>s.n))];}
/* 已转出/不参与日常管理的学生（2026-12-21 用户要求陈馨然、李博文不再出现在日常页）。
   只从 roster()（在册口径）剔除：作业/随机点名/目标生/积分/谈心/违纪/抽背/值日校验全走 roster。
   成绩页/一生一档仍走 stu()/byN()（按考试名单），故保留这两人的历史成绩可查。
   ⚠️ 不要改 allStudentNames()（它是成绩历史与家长查询的底稿，剔除会丢成绩）。 */
const LEFT_STUDENTS=["陈馨然","李博文"];
function isLeft(n){return LEFT_STUDENTS.indexOf(n)>=0;}
/* 班级在册名单：座位名单 ∪ 全部考试名单，再剔除已转出学生。
   点名/随机点名/导出/考勤用此口径——座里的转学生（如严格）可能不在当前考试名单，
   原用 stu()（当前场）会漏掉他：点名可点但出勤率不变、导出无此人、随机永不抽中。
   成绩页/档案仍用 stu()（按当前考试口径，不混入仅座位有的人）。 */
function roster(){
  const seat=seatedSet(), all=allStudentNames();
  return [...seat, ...all.filter(n=>!seat.has(n))].filter(n=>!isLeft(n));
}
function parentBound(){
  try{const nm=(LS(_PB_KEY,"")||"").trim();if(!nm)return null;
    return allStudentNames().indexOf(nm)>=0?nm:null;
  }catch(e){return null;}
}
function parentBind(nm){
  if(!PARENT||!nm)return;
  try{LSset(_PB_KEY,nm);}catch(e){}
  LOCK_STU=nm; CUR_STU=nm;
}
let LOCK_STU=null;  /* 本机已绑定的学生；在 boot() 数据就绪后由 parentBound() 赋值 */
/* 图例用内联 SVG 性别图标（与座位卡 .g-badge 同款绘制），避免 Unicode ♀/♂ 字形基线不同导致上浮/下沉 */
const _GS='stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" style="flex:none"';
const GSVG_F=`<svg viewBox="0 0 24 24" width="13" height="13" ${_GS} stroke="#ec4899"><circle cx="12" cy="8" r="5"/><line x1="12" y1="13" x2="12" y2="22"/><line x1="7" y1="17.5" x2="17" y2="17.5"/></svg>`;
const GSVG_M=`<svg viewBox="0 0 24 24" width="13" height="13" ${_GS} stroke="#2563eb"><circle cx="12" cy="8" r="5"/><line x1="12" y1="13" x2="12" y2="21"/><path d="M8.5 18 L12 21.5 L15.5 18"/></svg>`;
let CUR=PARENT?"pf":"ov", CUR_STU=LOCK_STU, CUR_EXAM=DATA.meta.default;

/* ---------- 常量 ---------- */
const EDGE={y:"达本一",u:"本一线上10分",d:"本一线下10分",b:"达本科",n:"未达本科",x:"无数据"};
const EBG={y:"#a5d6a7",u:"#ffd54f",d:"#ff8a65",b:"#90caf9",n:"#cfd8dc",x:"#ffffff"};
const EDGE_RANK={y:5,u:4,d:3,b:2,n:1,x:0};
function edgeRank(e){return EDGE_RANK[e]||0;}
const SUBS=["语文","数学","英语","物理","化学","地理","体育"];
const SCOL={"语文":"#c00000","数学":"#0070c0","英语":"#2e7d32","物理":"#e65100","化学":"#6a1b9a","地理":"#00838f","体育":"#455a64"};
const FULL={"语文":150,"数学":150,"英语":150,"物理":100,"化学":100,"地理":100};
const EX=()=>DATA.exams[CUR_EXAM];
const stu=()=>EX().students;
const byN=n=>stu().find(s=>s.n===n);
const eC=s=>EBG[s]||"#fff";

/* ---------- 跨考试聚合（各科折线图 / 导入派生 共用） ---------- */
const SUBJ_SCORED=["语文","数学","英语","物理","化学","地理"];
const EXAMS=()=>DATA.meta.examOrder;
/* 考试短名：横轴/表头防重叠用（悬停 title 仍有全名） */
const EXSHORT={"高二上期中":"上期中","高二上期末":"上期末","高二下期中":"下期中","高二下期末":"下期末","高三进班":"进班","高三第一次月测":"一月测","高三第二次月测":"二月测","高三期初联考":"期初","高三第三次监测":"三监测","第三次监测":"三监测","第四次监测":"四监测","期中考试":"期中","金太阳联考":"金太阳"};
const shortEx=x=>EXSHORT[x]||x;
function examSubjAvg(sub){return EXAMS().map(e=>{const a=DATA.exams[e].stats.subAvg[sub];return (a==null||isNaN(a))?null:a;});}
function examSubjRate(sub){return EXAMS().map(e=>{const a=DATA.exams[e].stats.subAvg[sub],f=FULL[sub];return (a==null||!f)?null:+(a/f*100).toFixed(1);});}
function examStuSubj(name,sub){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);const v=s&&s.s?.[sub];return (v==null||isNaN(v))?null:v;});}
function examStuRate(name,sub){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);const v=s&&s.s?.[sub];return (v==null||!FULL[sub])?null:+(v/FULL[sub]*100).toFixed(1);});}
function examStuZ(name){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);return (s&&s.z!=null&&!isNaN(s.z))?s.z:null;});}
function examStuRank(name){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);return (s&&s.r!=null)?s.r:null;});}
function examStuL(name){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);return (s&&s.l!=null)?s.l:null;});}
function examStuE(name){return EXAMS().map(e=>{const s=(DATA.exams[e].students||[]).find(x=>x.n===name);return (s&&s.e)?s.e:null;});}
/* 某生某科逐场班内名次（同分同名次）；用于一生一档·各科班内排名走势 */
function examStuSubjRank(name,sub){return EXAMS().map(e=>{const m=rankMap(e,sub);return m[name]!=null?m[name]:null;});}
/* 某场考试、某科目的班内排名映射（同分同名次） */
/* 名次表缓存：rankMap 为纯函数，但成绩表每格、谈心推荐嵌套循环都会反复调用，
   旧实现每次全场 filter+sort（成绩页约 354 次、谈心页可达数百次）。缓存键 exam|sub，
   并保存 DATA.exams[exam].students 的引用，引用变化即自动失效（换场/导入/重算都会换引用）；
   mergeExam 另显式清一次缓存兜底。返回值结构与未缓存时完全一致。 */
let _rankCache={};
function rankMap(exam,sub){
  const ex=DATA.exams[exam];if(!ex)return {};
  const sts=ex.students||[],key=exam+"\u0001"+sub,hit=_rankCache[key];
  if(hit&&hit.sts===sts)return hit.map;
  const gv=sub==="总分"?st=>st.z:st=>st.s?.[sub];
  const arr=sts.filter(s=>gv(s)!=null&&isFinite(gv(s))).sort((a,b)=>gv(b)-gv(a));
  const m={};let pv=null,pk=0;
  arr.forEach((s,i)=>{const v=gv(s);if(pv!==null&&v===pv)m[s.n]=pk;else{pk=i+1;m[s.n]=pk;pv=v;}});
  _rankCache[key]={sts,map:m};return m;
}
function _clearRankCache(){_rankCache={};}
/* 某场考试的年级（理科）名次映射 */
function gradeMap(exam){const m={};(DATA.exams[exam].students||[]).forEach(s=>{m[s.n]=s.l!=null?s.l:null;});return m;}
/* 班内后1/4弱科：返回 {name:[subj...]} */
function computeWeak(stus,exam){
  /* 成绩差=班内后1/4，与数据层 compute_weak、computeSkew 统一按名次口径（第1名最好，rank>N*0.75 为差）。
     传 exam 时用已缓存的 rankMap(同分同名次)，否则按传入 stus 现算名次；导入新考试走后者。 */
  const out={};
  SUBJ_SCORED.forEach(sub=>{
    let rk;
    if(exam){const m=rankMap(exam,sub);rk=n=>m[n];}
    else{
      const arr=stus.map(s=>({n:s.n,v:s.s&&s.s[sub]})).filter(o=>o.v!=null&&!isNaN(o.v)).sort((a,b)=>b.v-a.v);
      const m={};let pv=null,pk=0;
      arr.forEach((o,i)=>{const v=o.v;if(pv!==null&&v===pv)m[o.n]=pk;else{pk=i+1;m[o.n]=pk;pv=v;}});
      rk=n=>m[n];
    }
    const N=stus.length,thr=N*0.75;
    stus.forEach(s=>{const r=rk(s.n);if(r!=null&&r>thr){if(!out[s.n])out[s.n]=[];out[s.n].push(sub);}});
  });
  return out;
}
function edgeTag(z,ben,benke){
  if(z==null||isNaN(z))return "x";
  if(ben!=null){
    if(z>=ben+10)return "y";          /* 稳达本一：超本一线 10 分以上 */
    if(z>=ben)return "u";             /* 本一线上 10 分临界（0~10 分） */
    if(z>=ben-10)return "d";          /* 本一线下 10 分临界 */
  }
  if(benke!=null&&z>=benke)return "b";  /* 达本科（未达本一） */
  return "n";  /* 未达本科 */
}
/* 根据现有 examOrder 重算所有考试的 histQ / p(进步) / avgQ（基线=上一场，逐场环比） */
/* 弱科两类（全按班内排名，不按绝对得分率）：
   成绩差 s.w = 班内后1/4（数据层已算，沿用）；
   偏科   s.wx= 该科班内名次不在后1/4，但明显落后于「该生本人其他科的平均名次」。
   用名次而非得分率：语数英普遍高分、物理普遍低分的班级里，靠分数判偏科会失真，
   名次口径衡量的是「这科在班里相对我自己其他科掉队多少」，与教学直觉一致。
   阈值 = 班额 SK_TH（约9名）；成绩差与偏科基本互斥（后1/4的科不再标偏科）。 */
const SK_TH=0.15;
function computeSkew(exam){
  const E=DATA.exams[exam];if(!E)return {};
  const subs=SUBJ_SCORED.filter(sub=>(E.students||[]).some(s=>s.s&&s.s[sub]!=null));
  const N=(E.students||[]).length,th=N*SK_TH,relThr=N*0.75;
  const rm={};subs.forEach(sub=>rm[sub]=rankMap(exam,sub));
  const out={};
  (E.students||[]).forEach(s=>{
    const es=subs.map(sub=>({sub,r:rm[sub][s.n]})).filter(x=>x.r!=null);
    if(es.length<2)return;
    const sum=es.reduce((a,x)=>a+x.r,0),wx=[];
    es.forEach(({sub,r})=>{
      if(r>relThr)return;                       /* 后1/4=成绩差，不再重复标偏科 */
      const meanOther=(sum-r)/(es.length-1);
      if(r-meanOther>th)wx.push(sub);
    });
    if(wx.length)out[s.n]=wx;
  });
  return out;
}
function recomputeTrail(){
  const exs=EXAMS();if(!exs.length)return;
  exs.forEach((e,i)=>{
    const E=DATA.exams[e];const ref=i>0?DATA.exams[exs[i-1]]:E;const rh={};
    (E.students||[]).forEach(s=>{const r=ref.students.find(x=>x.n===s.n);rh[s.n]={z:r&&r.z!=null?r.z:null,r:r&&r.r!=null?r.r:null};});
    E.histQ=rh;
    E.stats.avgQ=(i>0?(ref.stats.avg):E.stats.avg);
    const skew=computeSkew(e);                  /* 偏科随数据/场次实时重算（含云端合并） */
    E.students.forEach(s=>{s.p=(i>0&&rh[s.n]&&rh[s.n].r!=null&&s.r!=null)?(rh[s.n].r-s.r):null;s.wx=skew[s.n]||[];});
  });
}
/* 当前考试的上一场名（用于"vs上场"文案） */
function prevExam(){const exs=EXAMS(),i=exs.indexOf(CUR_EXAM);return i>0?exs[i-1]:null;}

/* ---------- 本地存储（作业/积分/点名/培优备注记录/谈心） ---------- */
function LS(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function LSset(k,v){
  try{localStorage.setItem(k,JSON.stringify(v));}
  catch(e){
    /* 存储配额满 / iOS 隐私模式禁用：降级为内存态不中断操作链，给可见提示（toast 已全局关闭） */
    if(typeof pubToast==="function")pubToast("⚠ 本机存储写入失败（空间已满或隐私模式），请先导出备份",false);
    return;
  }
  /* 积分流水写入即自动同步到云端/手机（早读±2、作业表扬批评、手动加减分全覆盖）；
     接收远端消息时由 PT_APPLYING 抑制回环。延迟发布合并连续写入。 */
  if(k==="g16_pt"&&!PT_APPLYING&&typeof PARENT!=="undefined"&&!PARENT&&typeof PT_publish==="function")PT_publish();
}
function todayStr(){const d=new Date(),p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
function download(name,text){const b=new Blob([text],{type:"application/json"});const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;a.style.display="none";document.body.appendChild(a);a.click();setTimeout(()=>{try{document.body.removeChild(a);}catch(e){}URL.revokeObjectURL(u);},120);}
function esc(s){return (s==null?"":String(s)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function seatedSet(){const st=seatData(),set=new Set();st.rows.forEach(r=>r.slice(1).forEach(n=>{if(n&&n!=="空座")set.add(n);}));st.front.forEach(n=>set.add(n));return set;}
/* 点名应到名单：只按座位表实际在座的人计，空座位不计入总人数。
   与 roster() 的区别：roster()=座位∪全部考试名单，会把「座位已空但仍在历史成绩名单」的人算进来（16班空5座→显示62人，实际在座60）；
   rollRoster() 含在座但不在考试名单的转学生（seatedSet 已保证），故排除空座人后人数=实际在座数。
   座位已空的人仍在下方「未排座位名单」显示、可点名，但不计入应到总数与出勤率。 */
function rollRoster(){const st=seatData(),out=[],seen=new Set();
  const add=n=>{if(n&&n!=="空座"&&!seen.has(n)){seen.add(n);out.push(n);}};
  st.rows.forEach(r=>r.slice(1).forEach(add)); st.front.forEach(add); return out;}
function kpi(v,l,d){return `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div>${d||""}</div>`;}

/* ---------- 零依赖 Excel(.xlsx) 生成器：store-zip + OOXML inlineStr（无需任何外部库，离线可用） ---------- */
function xlsxDownload(filename, sheets){
  const enc=new TextEncoder();
  const crcTab=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
  const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=crcTab[(c^u[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
  const colRef=c=>{let s="";c++;while(c>0){s=String.fromCharCode(65+(c-1)%26)+s;c=Math.floor((c-1)/26);}return s;};
  const xesc=s=>esc(s==null?"":s);
  const sheetXml=rows=>{let x=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`;
    rows.forEach((r,ri)=>{x+=`<row r="${ri+1}">`;r.forEach((c,ci)=>{const ref=colRef(ci)+(ri+1);
      if(typeof c==="number"&&isFinite(c))x+=`<c r="${ref}"><v>${c}</v></c>`;
      else x+=`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xesc(c)}</t></is></c>`;});x+=`</row>`;});
    return x+`</sheetData></worksheet>`;};
  const names=sheets.map(s=>String(s.name||"Sheet").replace(/[\\/*?:\[\]]/g,"").slice(0,31)||"Sheet");
  const sxml=sheets.map(s=>sheetXml(s.rows));
  const ct=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`;
  const rels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdWb" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const wb=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n,i)=>`<sheet name="${xesc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`;
  const wbRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}</Relationships>`;
  const files=[["[Content_Types].xml",ct],["_rels/.rels",rels],["xl/workbook.xml",wb],["xl/_rels/workbook.xml.rels",wbRels]];
  sxml.forEach((x,i)=>files.push([`xl/worksheets/sheet${i+1}.xml`,x]));
  const u16=n=>[n&255,(n>>8)&255], u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];
  const parts=[], central=[]; let offset=0;
  files.forEach(([name,content])=>{
    const nb=enc.encode(name), db=enc.encode(content), crc=crc32(db);
    const lp=new Uint8Array([0x50,0x4b,0x03,0x04, 0x14,0, 0,0, 0,0, 0,0, 0,0, ...u32(crc), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0), ...nb, ...db]);
    parts.push(lp);
    central.push(new Uint8Array([0x50,0x4b,0x01,0x02, 0x14,0, 0x14,0, 0,0, 0,0, 0,0, 0,0, ...u32(crc), ...u32(db.length), ...u32(db.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), 0,0, 0,0,0,0, ...u32(offset), ...nb]));
    offset+=lp.length;
  });
  const cenLen=central.reduce((a,c)=>a+c.length,0);
  const end=new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cenLen),...u32(offset),0,0]);
  const total=parts.reduce((a,c)=>a+c.length,0)+cenLen+end.length;
  const out=new Uint8Array(total); let pos=0;
  parts.forEach(c=>{out.set(c,pos);pos+=c.length;}); central.forEach(c=>{out.set(c,pos);pos+=c.length;}); out.set(end,pos);
  const b=new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const u=URL.createObjectURL(b);
  const a=document.createElement("a"); a.href=u; a.download=filename; a.style.display="none";
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ try{document.body.removeChild(a);}catch(e){} URL.revokeObjectURL(u); }, 120);
}
/* ---------- 零依赖 Canvas 图表引擎（折线 / 柱状 / 雷达 / 环形，DPR 自适应，离线可用） ---------- */
const CHARTS=new Map();           /* canvas -> 重绘闭包 */
let PENDING=[];                   /* 本轮待绘制（视图插入 DOM 后统一执行） */
function setupHi(cv){const dpr=window.devicePixelRatio||1;if(!cv.dataset.h)cv.dataset.h=cv.getAttribute("height")||160;  /* 高度只读一次缓存：cv.height=W*dpr 会改写 height 属性，重复绘制若重读属性会按 dpr 翻倍爆表（iOS dpr=2/3 必现） */const W=cv.clientWidth||(cv.parentElement&&cv.parentElement.clientWidth)||300;const H=parseInt(cv.dataset.h)||160;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+"px";cv.style.height=H+"px";if(cv.dataset.free!=="1")cv.style.maxWidth="100%";const c=cv.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);return{c,W,H};}
/* 大图自适应：画布始终保持容器 100% 宽，9 场标签靠短名+两行交错排布，不做横向滑动 */
function scCv(id,h){return `<canvas id="${id}" class="chart" height="${h}" style="width:100%;height:${h}px"></canvas>`;}
function regDraw(cv,fn,o){CHARTS.set(cv,()=>fn(cv,o));fn(cv,o);}
function chartDraw(id,o,fn){PENDING.push(()=>{const cv=document.getElementById(id);if(cv)regDraw(cv,fn,o);});}
window.addEventListener("resize",()=>{CHARTS.forEach(f=>{try{f();}catch(e){}});});
function drawLineChart(cv,o){
  const {c,W,H}=setupHi(cv);const pad={l:38,r:12,t:16,b:26};const L=(o.labels||[]).map(shortEx),S=o.series||[];
  let all=[];S.forEach(s=>(s.data||[]).forEach(v=>{if(v!=null&&isFinite(v))all.push(v);}));if(!all.length)return;
  // 横轴防重叠：短名仍放不下时两行交错显示（偶数行在上、奇数行在下）
  c.font="10px -apple-system,sans-serif";
  const axGap=L.length>1?(W-pad.l-pad.r)/(L.length-1):W;
  const axW=L.length?Math.max.apply(null,L.map(t=>t.length*10+2)):0;
  const axStag=axW>axGap;if(axStag)pad.b=40;
  let ymin=o.yMin!=null?o.yMin:Math.min.apply(null,all),ymax=o.yMax!=null?o.yMax:Math.max.apply(null,all);
  if(ymin===ymax){ymin-=1;ymax+=1;}const p=(ymax-ymin)*0.12;ymin-=p;ymax+=p;
  const xf=i=>L.length>1?pad.l+(W-pad.l-pad.r)*i/(L.length-1):(pad.l+W-pad.l-pad.r)/2;
  // invertY: 名次轴翻转——rank 1（最好）在顶部，rank N 在底部，进步（名次变小）= 线向上
  const yf=v=>o.invertY?pad.t+(H-pad.t-pad.b)*((v-ymin)/(ymax-ymin)):pad.t+(H-pad.t-pad.b)*(1-(v-ymin)/(ymax-ymin));
  c.font="10px -apple-system,sans-serif";c.textAlign="right";c.textBaseline="middle";
  const tk=4;for(let i=0;i<=tk;i++){const v=ymin+(ymax-ymin)*i/tk,yy=yf(v);c.strokeStyle="#eef1f6";c.lineWidth=1;c.beginPath();c.moveTo(pad.l,yy);c.lineTo(W-pad.r,yy);c.stroke();c.fillStyle="#94a3b8";c.fillText(Math.round(v),pad.l-4,yy);}
  c.textAlign="center";c.textBaseline="top";c.fillStyle="#64748b";L.forEach((lb,i)=>c.fillText(lb,xf(i),H-pad.b+5+(axStag&&i%2?13:0)));
  S.forEach(s=>{const d=s.data||[];
    if(s.fill){c.beginPath();let st=false;d.forEach((v,i)=>{if(v==null){st=false;return;}const xx=xf(i),yy=yf(v);if(!st){c.moveTo(xx,yy);st=true;}else c.lineTo(xx,yy);});if(st){c.lineTo(xf(d.length-1),yf(ymin));c.lineTo(xf(0),yf(ymin));c.closePath();c.fillStyle=s.fill;c.fill();}}
    c.strokeStyle=s.color;c.lineWidth=2.4;c.lineJoin="round";c.beginPath();let st=false;d.forEach((v,i)=>{if(v==null){st=false;return;}const xx=xf(i),yy=yf(v);if(!st){c.moveTo(xx,yy);st=true;}else c.lineTo(xx,yy);});c.stroke();
    d.forEach((v,i)=>{if(v==null)return;c.fillStyle=s.color;c.beginPath();c.arc(xf(i),yf(v),3.2,0,7);c.fill();c.lineWidth=2;c.strokeStyle="#fff";c.stroke();});
    /* 点旁数字（showVal 开关，仅一生一档两个排名图开启）：相邻点上下交错避让，靠边自动翻面，白描边保证压线也清晰 */
    if(o.showVal){
      c.font="700 9.5px -apple-system,sans-serif";c.textAlign="center";
      d.forEach((v,i)=>{if(v==null)return;const xx=xf(i),yy=yf(v);
        let up=i%2===0;if(yy-pad.t<17)up=false;if(H-pad.b-yy<17)up=true;
        c.textBaseline=up?"bottom":"top";const ty=up?yy-7:yy+7,txt=String(v);
        const tx=i===0?xx+8:(i===d.length-1?xx-8:xx);  /* 首尾点让开纵轴刻度与画布边缘 */
        c.lineWidth=3;c.strokeStyle="rgba(255,255,255,.95)";c.strokeText(txt,tx,ty);
        c.fillStyle="#334155";c.fillText(txt,tx,ty);
      });
    }
  });
}
function drawBarChart(cv,o){
  const {c,W,H}=setupHi(cv);const pad={l:38,r:12,t:16,b:26};const L=o.labels||[],S=o.series||[],stk=o.stacked;
  let all=[];S.forEach(s=>(s.data||[]).forEach(v=>{if(v!=null)all.push(v);}));if(!all.length)return;
  let ymax=o.yMax!=null?o.yMax:Math.max.apply(null,all);ymax=ymax*1.1||1;
  const x0=pad.l,x1=W-pad.r,yf=v=>pad.t+(H-pad.t-pad.b)*(1-v/ymax);
  c.font="10px -apple-system,sans-serif";c.textAlign="right";c.textBaseline="middle";
  const tk=4;for(let i=0;i<=tk;i++){const v=ymax*i/tk,yy=yf(v);c.strokeStyle="#eef1f6";c.lineWidth=1;c.beginPath();c.moveTo(x0,yy);c.lineTo(x1,yy);c.stroke();c.fillStyle="#94a3b8";c.fillText(Math.round(v),x0-4,yy);}
  const n=L.length,gap=0.3,groupW=(x1-x0)/n,bw=stk?groupW*(1-gap):groupW*(1-gap)/S.length;
  L.forEach((lb,i)=>{const gx=x0+groupW*i+groupW*gap/2;
    if(stk){let acc=0;S.forEach(s=>{const v=s.data?.[i]||0,y0=yf(acc),y1=yf(acc+v);c.fillStyle=s.color;c.fillRect(gx,y1,bw,y0-y1);acc+=v;});c.fillStyle="#64748b";c.textAlign="center";c.textBaseline="top";c.fillText(lb,gx+bw/2,H-pad.b+5);}
    else{S.forEach((s,j)=>{const v=s.data?.[i]||0,y1=yf(v);c.fillStyle=s.color;c.fillRect(gx+bw*j+1,y1,bw-2,(H-pad.b)-y1);});c.fillStyle="#64748b";c.textAlign="center";c.textBaseline="top";c.fillText(lb,gx+groupW*(1-gap)/2,H-pad.b+5);}
  });
}
function drawRadar(cv,o){
  const {c,W,H}=setupHi(cv);const L=o.labels||[],S=o.series||[],mx=o.max||100,cx=W/2,cy=H/2+4,R=Math.min(W,H)/2-26,N=L.length;if(N<3)return;
  const ang=i=>-Math.PI/2+i*2*Math.PI/N;
  c.strokeStyle="#e8edf3";c.fillStyle="#f1f5f9";
  for(let ring=1;ring<=4;ring++){const rr=R*ring/4;c.beginPath();L.forEach((_,i)=>{const a=ang(i),x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.fill();c.stroke();}
  c.font="10px -apple-system,sans-serif";c.textAlign="center";c.textBaseline="middle";
  L.forEach((lb,i)=>{const a=ang(i),x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;c.strokeStyle="#e8edf3";c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();c.fillStyle="#64748b";c.fillText(lb,x+Math.cos(a)*12,y+Math.sin(a)*12);});
  S.forEach(s=>{c.beginPath();L.forEach((_,i)=>{const a=ang(i),rr=R*(Math.max(0,Math.min(mx,s.data[i]||0))/mx),x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.fillStyle=s.fill||"rgba(30,58,138,.12)";c.fill();c.strokeStyle=s.color;c.lineWidth=2;c.stroke();});
}
function chartLegend(items){return `<div class="chart-legend">`+items.map(it=>`<span class="lg-item"><i style="background:${it.color}"></i>${it.name}</span>`).join("")+`</div>`;}
function drawSpark(cv,o){const {c,W,H}=setupHi(cv);const d=o.data||[];if(d.length<2)return;const pad=5,mn=Math.min.apply(null,d),mx=Math.max.apply(null,d),rng=(mx-mn)||1;const x=i=>pad+(W-2*pad)*i/(d.length-1),y=v=>H-pad-(H-2*pad)*((v-mn)/rng);c.strokeStyle=o.color||"#1e3a8a";c.lineWidth=d.length>6?1.8:2.6;c.lineJoin="round";c.beginPath();d.forEach((v,i)=>{const xx=x(i),yy=y(v);i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.stroke();c.fillStyle=o.color||"#1e3a8a";c.beginPath();c.arc(x(d.length-1),y(d[d.length-1]),d.length>6?2.6:3.4,0,7);c.fill();}
/* 迷你折线（small multiples 单科专用）：每科独立纵轴，互不重叠；o.tags 可在数据点上方标注（如班级排名） */
function drawMiniLine(cv,o){
  const {c,W,H}=setupHi(cv);const d=o.data||[];const vals=d.filter(v=>v!=null&&isFinite(v));
  const pad={l:6,r:6,t:o.tags?16:8,b:6};
  if(vals.length===0){c.fillStyle="#94a3b8";c.font="11px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("无数据",W/2,H/2);return;}
  let mn=o.yMin!=null?o.yMin:Math.min.apply(null,vals), mx=o.yMax!=null?o.yMax:Math.max.apply(null,vals);
  if(mn===mx){const h=(o.rangeHint||10);mn-=h;mx+=h;}
  const p=(mx-mn)*0.16;if(o.yMin==null)mn-=p;if(o.yMax==null)mx+=p;
  if(mx<=mn)mx=mn+1;
  const n=d.length, xf=i=> n>1? pad.l+(W-pad.l-pad.r)*i/(n-1) : W/2;
  // invertY：名次轴翻转——rank 1（最好）在顶部，进步（名次变小）= 线向上
  const yf=v=> o.invertY? pad.t+(H-pad.t-pad.b)*((v-mn)/(mx-mn)) : pad.t+(H-pad.t-pad.b)*(1-(v-mn)/(mx-mn));
  c.strokeStyle="#eef2f7";c.lineWidth=1;
  [0,.5,1].forEach(t=>{const yy=pad.t+(H-pad.t-pad.b)*t;c.beginPath();c.moveTo(pad.l,yy);c.lineTo(W-pad.r,yy);c.stroke();});
  c.strokeStyle=o.color||"#1e3a8a";c.lineWidth=2.2;c.lineJoin="round";c.beginPath();let st=false;
  d.forEach((v,i)=>{if(v==null){st=false;return;}const xx=xf(i),yy=yf(v);if(!st){c.moveTo(xx,yy);st=true;}else c.lineTo(xx,yy);});c.stroke();
  d.forEach((v,i)=>{if(v==null)return;c.fillStyle=o.color;c.beginPath();c.arc(xf(i),yf(v),3,0,7);c.fill();c.lineWidth=1.6;c.strokeStyle="#fff";c.stroke();});
  if(o.tags){c.font="800 9.5px -apple-system,sans-serif";c.textAlign="center";c.textBaseline="bottom";
    d.forEach((t,i)=>{if(t==null||d[i]==null)return;c.fillStyle="#334155";c.fillText(String(t),xf(i),yf(d[i])-6);});}
}
/* 各科走势小图并列：title 标题，items=[{name,color,data,tags}]，opts={id,tag,cols,cellH,unit,yFix,tags} */
function trendGrid(title,items,opts){
  opts=opts||{};const cols=opts.cols||2,cellH=opts.cellH||104,id=opts.id||"tg";
  let h=`<div class="panel"><div class="panel-h"><span>${title}</span><span class="panel-tag">${opts.tag||""}</span></div>`;
  if(opts.note)h+=`<div class="note" style="margin:2px 0 0">${opts.note}</div>`;
  h+=`<div class="trend-grid${opts.cls?" "+opts.cls:""}" style="grid-template-columns:repeat(${cols},1fr)">`;
  items.forEach((it,i)=>{
    const arr=(it.data||[]),latest=[...arr].reverse().find(v=>v!=null);
    h+=`<div class="trend-cell"><div class="tc-h"><span class="tc-dot" style="background:${it.color}"></span>${it.name}<b class="tc-v">${latest!=null?latest+(opts.unit||""):""}</b></div><canvas id="${id}${i}" class="trend-cv" height="${cellH}" style="width:100%;height:${cellH}px"></canvas></div>`;
  });
  h+=`</div></div>`;
  items.forEach((it,i)=>chartDraw(id+i,{color:it.color,data:it.data,tags:opts.tags?opts.tags[i]:undefined,yMin:opts.yFix?opts.yFix[0]:undefined,yMax:opts.yFix?opts.yFix[1]:undefined,rangeHint:opts.rangeHint,invertY:opts.invertY},drawMiniLine));
  return h;
}
let HW_MODE="normal";     // normal | praise | critic（表扬/批评固定 ±2 分）
let HW_AUD=null;         // 作业面向：null=全班；数组=已选学生名单（部分同学）
let HW_AUD_WEAK=false;   // 作业面向：是否处于「薄弱」联动预选模式（高亮用）
let REC_AUD=null;        // 抽背面向：null=全班；数组=已选学生名单（部分同学 / 薄弱）
let REC_AUD_WEAK=false;  // 抽背面向：是否处于「薄弱」联动预选模式（高亮用）
let HW_COLLAPSED=new Set(LS("g16_hw_collapsed",[])); // 作业记录折叠状态（存 id 集合，持久化）
let HW_SEARCH="";        // 作业登记搜索框（姓名/拼音/首字母）
let HW_SORT="undone";    // 作业chip排序档：undone=未交优先 / pinyin=拼音序 / seat=座位序（循环切换）
let HW_UNDO=null;        // 作业批量操作撤销快照 {id, prevDone, label}
function hwToggleCollapse(id){if(HW_COLLAPSED.has(id))HW_COLLAPSED.delete(id);else HW_COLLAPSED.add(id);LSset("g16_hw_collapsed",[...HW_COLLAPSED]);refresh();}
/* 姓名匹配：输入中文/全拼/首字母均命中 */
function hwNameMatch(n,q){
  if(!q)return true;
  q=q.trim().toLowerCase();
  if(!q)return true;
  const py=(DATA.meta.initials||{})[n]||"", sm=(DATA.meta.initials||{})[n+"@sm"]||"";
  return n.toLowerCase().includes(q)||py.includes(q)||sm.includes(q);
}
/* 座位表三大组顺序：列1-3(左组) → 列4-6(中组) → 列7-9(右组)，组内按排从上到下；
   讲台前两人随后，未入座学生排最后（不丢人）。照搬座位表 3-3-3 走道布局。 */
function hwSeatOrder(){
  const st=seatData();
  const grp=[[],[],[]];
  (st.rows||[]).forEach(row=>{
    (row.slice(1)||[]).forEach((n,i)=>{ if(n&&n!=="空座"&&i<9) grp[Math.floor(i/3)].push(n); });
  });
  const seated=[...grp[0],...grp[1],...grp[2]];
  (st.front||[]).forEach(n=>{ if(n&&n!=="空座") seated.push(n); });
  const inSeat=new Set(seated);
  const rest=allStudentNames().filter(n=>!inSeat.has(n));   /* 未入座（转学生等）补末尾 */
  return [...seated,...rest];
}
/* 按当前排序档排列 chip 名单：拼音序用注入全拼；座位序照搬座位表三大组；未交优先保持原名单序 */
function hwSortNames(names){
  if(HW_SORT==="seat"){
    const order=hwSeatOrder(), pos=new Map(order.map((n,i)=>[n,i]));
    return names.slice().sort((a,b)=>(pos.has(a)?pos.get(a):1e9)-(pos.has(b)?pos.get(b):1e9));
  }
  if(HW_SORT==="pinyin"){
    const ini=DATA.meta.initials||{};
    return names.slice().sort((a,b)=>{
      const pa=ini[a]||a, pb=ini[b]||b;
      return pa.localeCompare(pb,"en");
    });
  }
  return names.slice();
}
/* 局部重渲染单条作业记录（不重建整页，消除抖动 + 保住滚动位置/输入草稿） */
function hwRepaint(id){
  const card=document.querySelector(`.hw-rec[data-id="${id}"]`);
  if(!card)return;
  const HW=LS("g16_hw",[]), it=HW.find(x=>x.id===id);
  if(!it)return;
  const aud=audList(it), done=new Set(it.done||[]);
  const sub=aud.filter(n=>done.has(n)).length, total=aud.length;
  const allDone=sub===total&&total;
  const cnt=card.querySelector(".hw-rec-count");
  if(cnt){cnt.textContent=sub+"/"+total;cnt.classList.toggle("done",!!allDone);}
  const body=card.querySelector(".hw-rec-body");
  if(body)body.innerHTML=hwRecBodyHTML(it);
}
/* 单条作业记录的 body HTML（供整页渲染与局部重渲染共用，保持一致） */
function hwRecBodyHTML(it){
  const aud=hwSortNames(audList(it)), done=new Set(it.done||[]);
  const undone=aud.filter(n=>!done.has(n));
  const gridCls=HW_MODE==="praise"?"mode-praise":HW_MODE==="critic"?"mode-critic":"";
  const q=HW_SEARCH.trim();
  const vis=aud.filter(n=>hwNameMatch(n,q));
  const visUndone=vis.filter(n=>!done.has(n)), visDone=vis.filter(n=>done.has(n));
  const chip=(n)=>{
    const on=done.has(n);
    const cls=HW_MODE==="praise"?"hw-chip":HW_MODE==="critic"?"hw-chip":(on?"hw-chip done":"hw-chip");
    const fn=HW_MODE==="praise"?`hwPraise(${it.id},'${n}')`:HW_MODE==="critic"?`hwCritic(${it.id},'${n}')`:`hwToggleLocal(${it.id},'${n}')`;
    return `<span class="hw-chip-wrap"><span class="hw-mini up" title="表扬+2（可填事由）" onclick="hwQuickPraise(${it.id},'${n}')">👍</span><span class="${cls}" onclick="${fn}">${n}</span><span class="hw-mini dn" title="批评−2（可填事由）" onclick="hwQuickCritic(${it.id},'${n}')">👎</span></span>`;
  };
  let h=`<div style="margin-top:11px;display:flex;gap:8px;flex-wrap:wrap">
    <button class="bigbtn" style="background:#e8f5e9;border-color:#43a047;color:#2e7d32" onclick="hwAllDone(${it.id})">✅ 全部已交</button>
    <button class="bigbtn" style="background:#fff" onclick="hwClear(${it.id})">🧹 全部未交</button>
    <button class="act-btn" onclick="hwExport(${it.id})"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出本记录</span></button>
    ${undone.length?`<button class="bigbtn" style="background:#fff;color:var(--c1);border-color:var(--c1)" onclick="hwCopyUndone(${it.id})">📋 复制未交名单</button>`:''}
    ${undone.length?`<button class="bigbtn" style="background:#ffebee;border-color:#ef5350;color:#c62828" onclick="hwPenalty(${it.id})">未交${undone.length}人 · 扣分</button>`:''}
    <button class="bigbtn" style="background:#fff;color:#ef5350;border-color:#fecaca;flex:0;min-width:72px" onclick="hwDel(${it.id})">删除</button>
  </div>`;
  if(HW_UNDO&&HW_UNDO.id===it.id)
    h+=`<div class="hw-undo"><span>${HW_UNDO.label}</span><button onclick="hwUndo(${it.id})">↩ 撤销</button></div>`;
  if(q) h+=`<div class="hw-search-hint">搜索「${q}」命中 ${vis.length} 人</div>`;
  if(HW_SORT==="undone" && HW_MODE==="normal"){
    h+=`<div class="hw-grp-t">未交 <b>${visUndone.length}</b></div><div class="hw-grid ${gridCls}">${visUndone.map(chip).join("")||'<span class="none">无</span>'}</div>`;
    h+=`<div class="hw-grp-t done">已交 <b>${visDone.length}</b></div><div class="hw-grid ${gridCls}">${visDone.map(chip).join("")||'<span class="none">无</span>'}</div>`;
  }else{
    h+=`<div class="hw-grid ${gridCls}">${vis.map(chip).join("")||'<span class="none">无匹配学生</span>'}</div>`;
  }
  if(it.penalty) h+=`<div class="hw-penalty">已执行未交扣分：${it.penalty} 分/人</div>`;
  h+=hwSituationHTML(it.id);   /* 本条作业的表扬/批评/扣分情况记录，直接可见 */
  return h;
}
/* 本条作业的情况记录（表扬/批评/未交扣分）：从积分流水按 hwId 过滤 */
function hwSituationHTML(id){
  const recs=LS("g16_pt",[]).filter(e=>e.hwId===id);
  if(!recs.length)return `<div class="hw-sit none">📋 本条暂无情况记录（点姓名旁 👍/👎 记录事由）</div>`;
  const good=recs.filter(e=>e.delta>0).length, bad=recs.filter(e=>e.delta<0).length;
  let h=`<div class="hw-sit"><div class="hw-sit-h">📋 本条情况记录 <span class="hw-sit-sum">👍${good} · 👎${bad}</span></div>`;
  recs.slice().reverse().forEach(e=>{
    h+=`<div class="hw-sit-row"><span><b>${e.name}</b>${srcTag(e.source)} <span class="hw-sit-r">${esc(e.reason||"")}</span></span><span class="hw-sit-rgt"><b style="color:${e.delta>0?'var(--ok)':'var(--red)'}">${e.delta>0?'+':''}${e.delta}</b><span class="hw-sit-del" title="删除该记录" onclick="hwDelSit(${e.id},${id})">×</span></span></div>`;
  });
  return h+`</div>`;
}
/* 人性化时间：刚刚 / N分钟前 / N小时前 / 昨天 / N天前 / 月-日 */
function relTime(t){if(!t)return"";const d=new Date(t),diff=Date.now()-d.getTime();const m=60000,h=3600000,day=86400000;const p=n=>String(n).padStart(2,"0");if(diff<0)return `${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;if(diff<m)return"刚刚";if(diff<h)return Math.floor(diff/m)+"分钟前";if(diff<day)return Math.floor(diff/h)+"小时前";if(diff<2*day)return"昨天";if(diff<7*day)return Math.floor(diff/day)+"天前";return `${p(d.getMonth()+1)}-${p(d.getDate())}`;}

/* ---------- 下拉刷新（小程序式：顶部下拉手势，触屏/鼠标均可，无按钮） ---------- */
let ptrActive=false,ptrDrag=false,ptrStartY=0,ptrPull=0;const PTR_MAX=84,PTR_TH=54;
const _ptr=()=>document.getElementById("ptr");
function ptrState(s){const b=_ptr();b.classList.toggle("show",s!=="idle");b.classList.toggle("spin",s==="spin");const ic=b.querySelector(".ptr-ic"),tx=b.querySelector(".ptr-t");
  if(s==="idle"){b.style.height="0px";}
  else if(s==="pull"){ic.textContent="↓";tx.textContent="下拉刷新";}
  else if(s==="armed"){ic.textContent="↑";tx.textContent="释放刷新";}
  else if(s==="spin"){ic.textContent="⟳";tx.textContent="刷新中…";}}
function onPtrDown(e){if(window.scrollY>0)return;const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;ptrActive=true;ptrDrag=false;ptrStartY=e.clientY;}
function onPtrMove(e){if(!ptrActive)return;const dy=e.clientY-ptrStartY;if(dy<=0){ptrPull=0;_ptr().style.height="0px";ptrState("idle");return;}if(window.scrollY>0){ptrPull=0;_ptr().style.height="0px";ptrState("idle");return;}
  if(dy>6){ptrDrag=true;if(e.cancelable)e.preventDefault();}
  if(!ptrDrag)return;
  ptrPull=Math.min(dy*0.5,PTR_MAX);_ptr().style.height=ptrPull+"px";
  ptrState(ptrPull>=PTR_TH?"armed":"pull");}
function onPtrUp(){if(!ptrActive)return;ptrActive=false;if(ptrDrag&&ptrPull>=PTR_TH){ptrState("spin");setTimeout(doRefresh,460);}else{ptrPull=0;ptrState("idle");}ptrDrag=false;}
function doRefresh(){try{refresh();}catch(e){}toast("🔄 已刷新");setTimeout(()=>{ptrPull=0;ptrState("idle");},560);}
document.addEventListener("pointerdown",onPtrDown,{passive:true});
document.addEventListener("pointermove",onPtrMove,{passive:false});
document.addEventListener("pointerup",onPtrUp,{passive:true});
document.addEventListener("pointercancel",onPtrUp,{passive:true});
/* 横滑/拖拽收尾抑制：捕获阶段拦截，防止 pointer 拖拽后合成的 click 误跳学生档案。
   内联 onclick（如 jumpStu）在目标阶段执行，必须捕获阶段才能拦住。
   窗口 350→120ms：合成 click 紧跟 touchend（几十毫秒），120ms 足够拦误触；
   原 350ms 会把横滑后 200ms 内的真实点击也吞掉（考试条横滑后点考试要点两次）。仍只抑制一次。 */
document.addEventListener("click",e=>{
  if(window._dragScrollEnd && Date.now()-window._dragScrollEnd<120){
    e.stopPropagation(); e.preventDefault(); window._dragScrollEnd=0;
  }
},true);

/* ---------- 底部 Tab 分组 ---------- */
const TABS=[
  {k:"ov", ic:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.6"/><rect x="14" y="3" width="7" height="5" rx="1.6"/><rect x="14" y="12" width="7" height="9" rx="1.6"/><rect x="3" y="16" width="7" height="5" rx="1.6"/></svg>', label:"概览", items:["ov"]},
  {k:"sc", ic:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16h16"/><path d="m7 14 3.5-3.5 3 3L20 6"/></svg>', label:"成绩", items:["sc","hs","pf","wk","sj","rp","tr"]},
  {k:"cl", ic:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>', label:"班级", items:["st","roll","rand","rd","py","tg","duty"]},
  {k:"tt", ic:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>', label:"课表", items:["tt","we","zx"]},
  {k:"rc", ic:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 2v3h6V2"/><path d="M8 11h8M8 15h5"/></svg>', label:"记录", items:["hw","pt","chat","disc","rec","memo","todo","backup"]},
];
const FNAME={ov:"概览",sc:"成绩",hs:"历次总表",pf:"一生一档",wk:"弱科补差",sj:"学科分析",rp:"家长通报",tr:"趋势分析",st:"座位表",roll:"点名",rand:"随机点名",rd:"早读之星",py:"培优补差",tg:"目标生",duty:"值日表",tt:"课程表",we:"周末课表",zx:"作息",hw:"作业",pt:"积分",chat:"谈心",disc:"违纪",rec:"抽背",memo:"备忘录",todo:"待办",backup:"备份"};
const TAB_OF={}; TABS.forEach(t=>t.items.forEach(k=>TAB_OF[k]=t.k));
let CUR_TAB="ov";
function switchTab(k){const t=TABS.find(x=>x.k===k);if(t)go(t.items[0]);}

/* 标签角标：记录页显示真实待办数（未完成待办 + 待回访），桌面侧边栏与移动端 tab 共用 */
function renderTabBadges(){
  try{
    const pend=(LS("g16_todo",[]).filter(t=>!t.done).length)
             +(LS("g16_chat",[]).filter(c=>c.follow).length);
    const el=document.querySelector('.tbadge[data-badge="rc"]');
    if(el)el.textContent=pend>0?(pend>99?"99+":String(pend)):"";
  }catch(e){}
}

/* ---------- 命令面板（Ctrl/Cmd+K）：跳转视图 / 查学生 / 切考试 ---------- */
let PA_ITEMS=[], PA_SEL=0;
/* 各视图独立图标 + 一句话说明，避免命令列表内图标/副标题雷同、难以分辨 */
const VICON={ov:"🏠",sc:"📊",hs:"📋",pf:"👤",wk:"🎯",sj:"📚",rp:"📣",tr:"📈",st:"🪑",roll:"✋",rand:"🎲",rd:"📣",py:"🌟",tg:"🎖",duty:"🧹",tt:"🗓",we:"📅",zx:"⏰",hw:"📝",pt:"💯",chat:"💬",disc:"⚠️",rec:"📖",memo:"📌",todo:"✅",backup:"💾"};
const VDESC={ov:"班级总览·学情仪表盘",sc:"成绩明细·排名筛选",hs:"历次总表·逐场对比",pf:"学生个人档案",wk:"弱科补差名单",sj:"学科能力画像",rp:"家长通报稿",tr:"趋势与进步分析",st:"座位表·智能排座",roll:"课堂点名记录",rand:"随机抽选学生",rd:"早读声音表扬·大屏展示",py:"培优补差记录",duty:"班级值日安排",tt:"周课表",we:"周末课表",zx:"作息时间表",hw:"作业登记",pt:"班级积分",chat:"谈心谈话",disc:"违纪台账·内部记录",rec:"抽背登记",memo:"备忘录",todo:"待办清单",backup:"数据导入/备份"};
function paBuild(){
  const views=TABS.flatMap(t=>t.items.map(k=>({ic:VICON[k]||t.ic,kind:"视图",t:FNAME[k],s:VDESC[k]||t.label,act:()=>{go(k);}})));
  const exams=DATA.meta.examOrder.map(e=>({ic:"📊",kind:"考试",t:e,s:"切换为当前考试场次",act:()=>setExam(e)}));
  const stus=stu().map(s=>({ic:"👤",kind:"学生",t:s.n,s:`班名 ${s.r??"—"} · ${EDGE[s.e]||""}`,act:()=>jumpStu(s.n)}));
  PA_ITEMS=views.concat(exams,stus);
}
function openPalette(){ if(PARENT)return; if(!PA_ITEMS.length)paBuild(); const p=document.getElementById("palette"); p.classList.add("show"); const i=document.getElementById("paInput"); i.value=""; paletteFilter(""); setTimeout(()=>{try{i.focus({preventScroll:true});}catch(e){}},30); }
function paletteClose(){ const p=document.getElementById("palette"); if(p)p.classList.remove("show"); }
const PA_HD={视图:"页面",考试:"考试场次",学生:"学生"};
function paletteFilter(q){
  q=(q||"").trim().toLowerCase();
  let list=PA_ITEMS;
  if(q)list=PA_ITEMS.filter(it=>(it.t+it.kind+(it.s||"")).toLowerCase().includes(q));
  PA_SEL=0;
  const shown=list.slice(0,40);
  const el=document.getElementById("paList"); el._list=shown;
  if(!shown.length){el.innerHTML=`<div class="pa-empty">未找到匹配项</div>`;return;}
  let html="",lastKind=null;
  shown.forEach((it,i)=>{
    if(it.kind!==lastKind){html+=`<div class="pa-hd">${PA_HD[it.kind]||it.kind}</div>`;lastKind=it.kind;}
    html+=`<div class="pa-item${i===0?" on":""}" onmouseenter="PA_SEL=${i};paletteHL()" onclick="palettePick(${i})"><span class="pa-ic">${it.ic}</span><div class="pa-tx"><div class="pa-t">${esc(it.t)}</div><div class="pa-s">${esc(it.s||"")}</div></div></div>`;
  });
  el.innerHTML=html;
}
function paletteHL(){ document.querySelectorAll("#paList .pa-item").forEach((e,i)=>e.classList.toggle("on",i===PA_SEL)); const on=document.querySelector("#paList .pa-item.on"); if(on)on.scrollIntoView({block:"nearest"}); }
function paletteKey(e){
  const n=document.querySelectorAll("#paList .pa-item").length;
  if(e.key==="ArrowDown"){e.preventDefault();PA_SEL=Math.min(PA_SEL+1,n-1);paletteHL();}
  else if(e.key==="ArrowUp"){e.preventDefault();PA_SEL=Math.max(PA_SEL-1,0);paletteHL();}
  else if(e.key==="Enter"){e.preventDefault();palettePick(PA_SEL);}
  else if(e.key==="Escape"){e.preventDefault();paletteClose();}
}
function palettePick(i){ const list=(document.getElementById("paList")._list)||PA_ITEMS; const it=list[i]; if(it){paletteClose();try{it.act();}catch(e){}} }

/* ---------- 启动 ---------- */
/* 测量底部 tabbar 实际高度（含手机安全区），写入 CSS 变量供 #main 底部留白精确贴合；
   每次视图切换/resize 都重算，避免刘海屏/横竖屏切换后留白虚高 */
function syncTabH(){
  try{
    const vv=window.visualViewport;
    const vh=(vv&&vv.height)?vv.height:window.innerHeight;
    /* 全应用统一「真实可视高度」--vvh：body 背景、导入弹层、命令面板、图片预览、成绩区等所有
       用到视口高度的地方都据此贴合。visualViewport 是地址栏展开后真正可用的高度，比 100vh 小一个
       地址栏；dvh 支持不佳的微信/企业微信 WebView 也准。这就是所有页面共用的智能贴合能力 */
    document.documentElement.style.setProperty('--vvh',Math.round(vh)+'px');
    const tb=document.getElementById('tabbar');
    if(!tb)return;
    const desktop=window.innerWidth>=1024;
    if(desktop){ document.documentElement.style.setProperty('--tabh','0px'); return; }
    document.documentElement.style.setProperty('--tabh',Math.ceil(tb.getBoundingClientRect().height)+'px');
    /* 成绩/历次总表：固定高度内部滚动区，用实测可视高度精确设定 #main，
       减去 header 与 tabbar 实测高度，底部最后一行始终贴合、不被盖住 */
    const M=document.getElementById('main');
    if(M&&document.body.classList.contains('view-sc')){
      const hd=document.querySelector('header');
      const hh=hd?hd.offsetHeight:120;
      const th=tb.getBoundingClientRect().height;
      M.style.height=Math.max(240,Math.round(vh-hh-th))+'px';
    }
  }catch(e){}
}
let _verLast=0;
function checkVersion(){
  if(PARENT || !/^https?:$/.test(location.protocol))return;
  const now=Date.now();
  if(now-_verLast<600000)return;   /* 10 分钟内不重复查，回前台低频复查即可 */
  _verLast=now;
  try{
    fetch('./version.json?cb='+now,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{
      if(v&&v.build&&v.build!==BUILD&&sessionStorage.getItem('__ver_fix')!==v.build){
        sessionStorage.setItem('__ver_fix',v.build);
        /* SW 已接管时绝不在此注销/清缓存/重载：sw.js 自带新 BUILD 会走正常更新流程。
           若两条更新链同时跑，会并发下载同一份页面，正是「更新后打开特别慢」的元凶。
           只在 SW 未控制(首次安装失败/被强缓存卡在旧版)时才自愈，且保留长期资源缓存。 */
        if(navigator.serviceWorker&&navigator.serviceWorker.controller){
          navigator.serviceWorker.getRegistration().then(reg=>{if(reg)reg.update().catch(()=>{});}).catch(()=>{});
          return;
        }
        const go2=()=>{try{location.replace(location.pathname+'?v='+v.build+location.hash);}catch(e){try{location.reload();}catch(_){}}};
        const p1=(navigator.serviceWorker?navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(x=>x.unregister()))):Promise.resolve());
        p1.then(()=>window.caches?caches.keys().then(ks=>Promise.all(ks.filter(k=>!k.includes('-assets-')).map(k=>caches.delete(k)))):null).catch(()=>{}).then(()=>setTimeout(go2,60));
      }else if(v&&v.build){try{sessionStorage.removeItem('__ver_fix');}catch(e){}}
    }).catch(()=>{});
  }catch(e){}
}
function boot(){
  /* 家长通用链接：数据就绪后读取本机已绑定姓名，锁定本人档案（刷新后仍保持） */
  if(PARENT){LOCK_STU=parentBound();if(LOCK_STU)CUR_STU=LOCK_STU;}
  recomputeTrail();  /* 首屏即算好 s.p/s.wx（之后 mergeExam 会再算），弱科页/概览才拿得到偏科数据 */
  loadSeatFromLS();
  /* 迁移：旧版本机性别纠正(_seatGKey) 合并进云同步的座位数据，避免历史纠正丢失 */
  try{ const _g=LS(_seatGKey,null); if(_g&&Object.keys(_g).length){ if(!SEAT_WORK)SEAT_WORK=cloneSeat(seatData()); if(!SEAT_WORK.gender)SEAT_WORK.gender={}; for(const k in _g){ if(!SEAT_WORK.gender[k])SEAT_WORK.gender[k]=_g[k]; } saveSeatToLS(); } }catch(e){}
  /* 真实性别名单一次性覆盖：清掉本机旧启发式误判（如「陈省男」被判男、「石欣鑫」被判女），
     仅执行一次；之后老师手动点性别切换仍以 SEAT_WORK.gender 为准，不被发版反复覆盖。 */
  try{
    const _real=DATA&&DATA.meta&&DATA.meta.gender;
    if(_real&&Object.keys(_real).length&&!LS("_seat_gender_real_v1",false)){
      if(!SEAT_WORK)SEAT_WORK=cloneSeat(seatData());
      if(!SEAT_WORK.gender)SEAT_WORK.gender={};
      for(const k in _real)SEAT_WORK.gender[k]=_real[k];
      saveSeatToLS(); LSset("_seat_gender_real_v1",true);
    }
  }catch(e){}
  renderHeaderInfo();
  document.getElementById("tabbar").innerHTML=TABS.map(t=>`<button data-tab="${t.k}"><span class="tic"><span class="ic">${t.ic}</span><span class="tbadge" data-badge="${t.k}"></span></span>${t.label}</button>`).join("");
  syncTabH();  /* 精确测算 tabbar 高度 → 各页底部留白动态贴合，消除大片空白 */
  renderTabBadges();
  document.querySelectorAll("#tabbar button").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  renderExamBar();
  document.getElementById("foot").textContent=PARENT?`高三16班 · 家长查询 · 成绩信息请勿外传 · v${BUILD}`:`高三16班班级工作台 · 教师自用 · 数据仅存于本设备浏览器 · v${BUILD}`;
  go(CUR);
  restoreReloadDraft();  /* SW 更新导致 controllerchange 自动 reload 后，恢复 reload 前未保存的输入草稿 */
  /* 同步：本机若已存链接且自动同步未关，开机即在后台自动重连（只需手动连接一次） */
  if(LS("g16_sync_auto","1")!=="0" && LS("g16_sync_url",""))setTimeout(SYNC_autoconn,120);
  /* 早读之星实时同步：固定班级 topic 自动连接（无需口令），手机/电脑打开即连，retain 推最新名单。家长版不连。 */
  if(!PARENT && typeof RD_mqttConnect==="function"){
    setTimeout(rdPrune,400);   /* 启动后清理 90 天前的早读历史，防止本地存储增长；不影响积分账本 */
    setTimeout(RD_mqttConnect,200);
    /* 回前台自愈：手机锁屏/切后台后 WebSocket 可能半死(readyState 仍 1 但消息已丢)或错过消息。
       回前台时对已连线路重发 SUBSCRIBE（broker 会再推一次 retain 最新名单 → 手机/电脑两端对齐），断线立即重连。
       解决「手机清了电脑没清」「锁屏后不同步」。 */
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden && typeof RD_rewake==="function") RD_rewake(); });
    window.addEventListener("pageshow",()=>{ if(typeof RD_rewake==="function") RD_rewake(); });
  }
  renderSyncBar();   /* 同步状态胶囊（同步时间显示在顶部标题栏） */
  /* 云端后台：启动拉取 + 多端同步（不可达自动回退本地，不影响首屏） */
  if(cloudBase()){
    setTimeout(cloudPull,300);
    setInterval(()=>{if(!document.hidden)cloudPull();},60000);
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ cloudPull(); if(_queue.length)flushQueue(); } });
    /* 2026-12-03：取消 6 秒自动发布。本机改动一律只存本机，只有点「☁ 发布到云端」才推云端。 */
    setSync("idle");                                /* 状态条初始态 */
    window.addEventListener("online",()=>{ _net=true; flushQueue(); cloudPull(); });
    window.addEventListener("offline",()=>{ _net=false; setSync("fail","当前离线"); });
  }
  /* 常驻定时刷新：后台标签页/家长查询页没必要跑，回前台时立即补齐。
     这样手机锁屏后不做无谓的 DOM 重建和本地读写，省电也更稳。
     回前台第一时间做跨天自愈：一体机/手机锁屏过夜后马上点早读，不再等下一个 60s 周期才顺延到今天。 */
  if(!PARENT){
    setInterval(()=>{if(!document.hidden){renderHeaderInfo();if(typeof rdCheckDay==='function')rdCheckDay();}},60000);
    setInterval(()=>{if(!document.hidden)ovTick();},60000);              /* 首页「此刻」每分钟局部刷新（当前时段/下一节课） */
    setInterval(()=>{if(!document.hidden)weLiveTick();},60000);          /* 周末课表：仅节次变化时局部刷新，不打断操作 */
    setInterval(()=>{if(!document.hidden)SYNC_autoTick();},30000);       /* 看板自动课程预告：每 30 秒更新留言框（本节/下节切换及时） */
    const wake=()=>{ if(document.hidden)return;
      renderHeaderInfo(); if(typeof rdCheckDay==='function')rdCheckDay();
      SYNC_autoTick(); ovTick(); weLiveTick(); checkVersion();
    };
    document.addEventListener("visibilitychange",wake);
    window.addEventListener("pageshow",wake);
  }
  window.addEventListener("resize",()=>{syncTabH();if(CUR==="tt")ttDrawNow();});
  /* 地址栏展开/收起会改变视觉视口（不改变 window 尺寸），此时实时重算成绩区高度，滚动区始终贴合可视区 */
  if(window.visualViewport){window.visualViewport.addEventListener("resize",syncTabH);window.visualViewport.addEventListener("scroll",syncTabH);}
  /* 桌面键盘快捷键：数字键切换导航、Esc 关闭弹层、Ctrl/Cmd+K 打开全局搜索面板 */
  const TAB_KEYS=TABS.map(t=>t.items[0]);
  /* ESC 关弹层须走完整清理：随机点名清 interval/timeout（否则名单凭空多一人），新闻清 iframe src（否则音频继续播） */
  function closeModals(){
    ["ttModal","impModal","shareLinkMask","scDetailMask"].forEach(id=>{const e=document.getElementById(id);if(e)e.classList.remove("show");});
    const rm=document.getElementById("randMask"); if(rm&&rm.classList.contains("show")&&typeof randClose==="function")randClose();
    const rd=document.getElementById("rdMask"); if(rd&&rd.classList.contains("show")&&typeof rdFullClose==="function")rdFullClose();
    const nm=document.getElementById("newsModal"); if(nm&&nm.classList.contains("show")&&typeof closeNewsModal==="function")closeNewsModal();
    const cf=document.getElementById("cfmMask"); if(cf&&cf.classList.contains("show")&&typeof cfmClose==="function")cfmClose();
  }
  window.addEventListener("keydown",e=>{
    if((e.metaKey||e.ctrlKey)&&(e.key==="k"||e.key==="K")){e.preventDefault();openPalette();return;}
    const ae=document.activeElement;
    if(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&e.key!=="Escape")return; /* 输入中不拦截数字键 */
    if(e.key==="Escape"){closeModals();return;}
    if(/^[1-9]$/.test(e.key)){const v=TAB_KEYS[+e.key-1];if(v){e.preventDefault();go(v);}}
  });
  /* 注册 Service Worker：首次加载后离线可用（不依赖网络）；部署后自动拉取最新版并在接管时刷新，避免旧缓存导致"刷新也看不到更新"。
     ⚠️ 加载优化(2026-12-12 两轮)：① SW fetch 改缓存优先(命中即返回/零网络)，日常打开秒开，只有版本更新才回源一次——
        网络优先+no-cache 会让每次打开都强制回源 GitHub，国内 6~7KB/s 下就是"加载太慢"的真因。
        ② 注册前若本页尚未被任何 SW 控制(hadController=false)，说明是全新访问/清缓存后的首次安装——
        此时 activate 的 clients.claim() 也会触发 controllerchange，若照旧 reload 会把 1.3MB 页面再下一遍(弱网肉眼可见两次骨架屏)。
        首次安装时页面本身就是最新内容、无需 reload；只有旧页面被新版 SW 接管(hadController=true)才 reload 以加载新版本。
     reload 前先捕获未保存草稿（作业/积分/谈话/备忘等草稿只在 DOM 里），reload 后 boot() 恢复，避免新版本上线时老师正在输入的内容凭空消失。 */
  if('serviceWorker' in navigator && !PARENT){try{
    const hadController=!!navigator.serviceWorker.controller;
    let reloaded=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!reloaded&&hadController){reloaded=true;captureReloadDraft();location.reload();}});
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{if(r&&r.waiting&&!reloaded){r.waiting.postMessage('skip');}}).catch(()=>{});
  }catch(e){}}
  /* 版本自检自愈：极端情况下（SW 更新失败/旧页被强缓存）手机会长期停在旧版、看不到任何新修复。
     开机 + 回前台低频复查拉 tiny version.json（no-store）：线上 BUILD 与本页不同 → 注销 SW + 清空所有缓存 + 带版本参数重载。
     sessionStorage 防死循环：同一 BUILD 只自愈一次。 */
  if(!PARENT && /^https?:$/.test(location.protocol))checkVersion();
  /* 首屏骨架屏淡出：预留极短帧让占位先绘制，再平滑过渡到真实内容（app 式加载观感） */
  setTimeout(()=>{document.body.classList.add("ready");},120);
  /* 返回顶部浮动按钮：长列表滚动超一屏后浮现，点击平滑回顶（rAF 节流） */
  const toTop=document.getElementById("toTop"); let ttRaf=0;
  window.addEventListener("scroll",()=>{
    if(ttRaf)return; ttRaf=requestAnimationFrame(()=>{ ttRaf=0; toTop.classList.toggle("show",window.scrollY>window.innerHeight*0.8); });
  },{passive:true});
  toTop.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
  /* 点击触感反馈：安卓/Chrome 支持 navigator.vibrate；iOS Safari 无此 API 自动跳过 */
  function vibe(ms){ try{ if(navigator.vibrate)navigator.vibrate(ms); }catch(e){} }
  document.addEventListener("click",e=>{
    if(e.target.closest(".bigbtn,.chip,.lb,.we-day,.py-card,.quick a,#tabbar button,.hs-chips button,.subj-chips .sc,.hw-chip,.card .btn")) vibe(8);
  });
}

/* ===================== 云端后台：课表/座位/作息 多端同步 + 免口令发布（任何人可改） ===================== */
const cloudBase=()=> (CLOUD&&CLOUD.enabled&&CLOUD.repo&&CLOUD.token)?{repo:CLOUD.repo,branch:CLOUD.branch||"main"}:null;
/* token 混淆还原：XOR(hex)。仅防随手窥探，非加密（与《后台数据存储与同步方法.md》同为可接受风险：token 即万能钥匙，前端内置） */
function xorStr(hex,k){ const b=[]; for(let i=0;i<hex.length;i+=2)b.push(parseInt(hex.substr(i,2),16)); let s=""; for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]^k.charCodeAt(i%k.length)); return s; }
function cloudTok(){ try{ return (typeof CLOUD.token==="string"&&CLOUD.token.indexOf("~x")===0)?xorStr(CLOUD.token.slice(2),CLOUD.obk||"gk26"):(CLOUD.token||""); }catch(e){ return ""; } }
/* 中文 UTF-8 <-> base64（裸 btoa 直传中文会炸；依据文档 §三 7） */
function utf8ToB64(str){ const bytes=new TextEncoder().encode(str); let bin=""; for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]); return btoa(bin); }
function b64ToUtf8(b64){ const bin=atob(b64); const bytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
const _shaCache={};
function _shaKey(repo,branch,path){ return repo+"@"+branch+"#"+path; }
async function ghFetch(url,opts){
  const ctrl=new AbortController(); const to=setTimeout(()=>ctrl.abort(),15000);   /* 文档 §三 6：15s 超时 */
  try{ return await fetch(url,{...opts,signal:ctrl.signal,cache:"no-store"}); }finally{ clearTimeout(to); }
}
/* ---------- 同步状态机：状态可视化 + 冲突防护 + 离线兜底 + 自动发布 ---------- */
let SYNC={st:"idle",last:null,msg:""};           /* idle|sync|ok|fail|conflict */
let _net=(typeof navigator!=="undefined")?(navigator.onLine!==false):true;
const _pullSha={};      /* key -> 上次拉取到的云端 sha（冲突检测基线） */
const _pubHash={};      /* key -> 上次成功发布内容哈希（自动发布增量判断） */
const _queue=[];        /* 离线/失败待发队列 {key,val} */
const _conflicts=new Set();  /* 当前存在云端冲突、尚未解决的 key 集合（状态条据此常驻显示冲突） */
let _autoTimer=null;
function cloudHash(v){ try{ const s=JSON.stringify(v); let h=5381; for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0; return h; }catch(e){ return 0; } }
function fmtHM(d){ try{ const t=(d instanceof Date)?d:new Date(d); return String(t.getHours()).padStart(2,"0")+":"+String(t.getMinutes()).padStart(2,"0"); }catch(e){ return ""; } }
function fmtTime(iso){ try{ const d=new Date(iso),now=new Date(); const md=(d.getMonth()+1)+"-"+d.getDate()+" "; return (d.toDateString()===now.toDateString()?"今天 ":md)+fmtHM(d); }catch(e){ return ""; } }
/* 取云端某 key 头部：sha / 最后修改时间 / 是否存在 / 是否离线（依据文档 §三 1/2） */
async function cloudHead(key){
  const b=cloudBase(); if(!b) return {err:true};
  const path=key+".json";
  try{
    const r=await ghFetch(`https://api.github.com/repos/${b.repo}/contents/${encodeURIComponent(path)}?ref=${b.branch}&t=${Date.now()}`,{headers:{Authorization:`Bearer ${cloudTok()}`,Accept:"application/vnd.github+json"}});
    if(r.status===404) return {exists:false,sha:null,updated:null};
    if(!r.ok) return {exists:true,err:true};
    const j=await r.json();
    return {exists:true,sha:j.sha,updated:(j.commit&&j.commit.committer&&j.commit.committer.date)||null};
  }catch(e){ return {offline:true}; }
}
function enqueue(key,val){ const i=_queue.findIndex(x=>x.key===key); if(i>=0)_queue[i].val=val; else _queue.push({key,val}); }
function setSync(st,msg){ SYNC.st=st; SYNC.msg=msg||""; if(st==="ok")SYNC.last=new Date(); renderSyncBar(); }
function renderSyncBar(){
  const chip=document.getElementById("syncChip"); if(!chip)return;
  /* 云端未启用：不显示同步胶囊 */
  if(!cloudBase()){ chip.style.display="none"; return; }
  chip.style.display="";
  let st=SYNC.st;
  /* 只要仍有未解决的冲突模块，状态条常驻冲突（即便其他模块已同步） */
  if(_conflicts.size>0 && st!=="sync") st="conflict";
  const t=SYNC.last?(" "+fmtHM(SYNC.last)):"";
  let dot="idle",txt="云端已就绪",act=false;
  if(st==="sync"){ dot="sync"; txt="同步中…"; }
  else if(st==="ok"){ dot="ok"; txt="已同步"+t; }
  else if(st==="conflict"){ dot="conflict"; txt="云端有他人改动"+t; act=true; }
  else if(st==="fail"){ dot="fail"; txt=(SYNC.msg||"同步失败")+(_queue.length?(" · 待发 "+_queue.length):""); act=true; }
  /* 手动发布制：本机有未发布改动时优先提示（点击给出「发布 / 保留」出路） */
  if(!act && anyLocalDirty()){ dot="conflict"; txt="本机有改动未发布"; act=true; }
  chip.className="hchip sync-chip"+(act?" act":"");
  chip.innerHTML='<span class="sc-dot '+dot+'"></span>'+txt;
  chip.onclick=act?syncRetry:null;   /* 冲突/失败时可点击重试或拉取最新 */
}
async function syncRetry(){
  /* 冲突态：给出明确出路，避免「有队列→flushQueue→又冲突」形成无法解决的死循环 */
  if(_conflicts.size){
    const hasLocal=_queue.length>0;
    const tip="☁ 云端有他人改动"+(hasLocal?"，本机也有尚未同步的内容":"")+"。\n\n"+
      "点「确定」= 拉取云端最新覆盖本机"+(hasLocal?"（本机未同步内容将放弃）":"")+"\n"+
      "点「取消」= 保留现状，稍后再处理";
    if(!await cfmWait(tip)) return;
    _queue.length=0; _conflicts.clear();   /* 采用云端为准：清掉待发队列与冲突标记 */
    /* 用户主动确认「采用云端覆盖本机」：直接强制拉取，不进 cloudPull 并发去重——
       否则启动时的后台拉取若在途（网络慢），本次确认会被排队吞掉，界面显示已同步但本机没变。 */
    _doPull(true);
    return;
  }
  /* 本机有未发布改动：给出明确出路，不默默覆盖也不偷偷发布 */
  if(anyLocalDirty()){
    const dirty=cloudAllKeys().filter(it=>localDirty(it.k)).map(it=>it.k);
    const names={[cloudSeatKey()]:"座位表",[cloudTtKey()]:"课表",[cloudSchedKey()]:"作息"};
    const label=dirty.map(k=>names[k]||k).join("、");
    const ok=await cfmWait("本机有未发布的改动："+label+"。\n\n"+
      "点「确定」= 立即发布到云端（全班同步）\n"+
      "点「取消」= 保留本机改动，稍后到对应页面发布");
    if(ok)publishDirty();
    return;
  }
  if(_queue.length)flushQueue(); else cloudPull();
}
/* 把本机所有未发布的改动一次性发布（状态胶囊「确定」入口；各页面也有独立发布按钮） */
async function publishDirty(){
  for(const it of cloudAllKeys()){
    if(!localDirty(it.k))continue;
    const val=it.get(); if(val==null)continue;
    try{ await cloudSet(it.k,val); }
    catch(e){ pubToast("⚠ 部分内容发布失败，已加入待发队列",false); return; }
  }
  pubToast("✅ 已把本机改动发布到云端",true);
}
/* 撤销本机未发布改动：拉云端已发布版覆盖本机（不碰云端）。座位/课表/作息各自入口。 */
async function discardLocal(kind){
  const isTT=kind==="tt", isZX=kind==="zx";
  const key=isTT?cloudTtKey():(isZX?cloudSchedKey():cloudSeatKey());
  if(!key){ toast("云端未启用"); return; }
  if(!localDirty(key)){ toast("本机没有未发布的改动"); return; }
  const name=isTT?"课表":(isZX?"作息":"座位表");
  if(!await cfmWait("放弃本机对"+name+"的未发布改动，恢复为云端已发布版本？（云端不受影响）"))return;
  pubToast("☁ 正在拉取已发布版…");
  const v=await cloudGet(key);
  if(!v){ pubToast("❌ 读取失败，本机改动已保留",false); return; }
  try{
    if(isTT){ LSset("g16_tt",v); }
    else if(isZX){ if(!v.groups)throw new Error("格式异常"); SCHED_WORK=v; LSset("g16_sched",v); }
    else{ SEAT_WORK=cloneSeat(v); saveSeatToLS(); }
    _syncMeta(key,v);               /* 基线重置为已发布版，脏标记消失 */
    refresh(); pubToast("↩ 已撤销本机改动，恢复为云端已发布版",true);
  }catch(e){ pubToast("❌ 撤销失败："+(e&&e.message||e),false); }
}
/* 离线/失败队列：恢复网络或手动重试时重发 */
async function flushQueue(){
  if(!_queue.length){ setSync(SYNC.last?"ok":"idle"); return; }
  if(!_net){ setSync("fail","仍离线，待发队列等待中"); return; }
  setSync("sync");
  const items=_queue.splice(0);
  for(const it of items){
    try{ await cloudSet(it.key,it.val,{auto:true}); }
    catch(e){ enqueue(it.key,it.val); }   /* 兜底重入队：冲突(auto)分支不会自动入队，避免本地改动静默丢失（enqueue 按 key 幂等，重复调用安全） */
  }
  if(!_queue.length) setSync(SYNC.last?"ok":"idle");
}
/* 所有已启用云端 key 的本地取值器（自动发布遍历用） */
function cloudAllKeys(){
  const arr=[];
  const sk=cloudSeatKey(),tk=cloudTtKey(),zk=cloudSchedKey();
  if(sk)arr.push({k:sk,get:seatData});
  if(tk)arr.push({k:tk,get:getTT});
  if(zk)arr.push({k:zk,get:()=>SCHED_WORK});
  return arr;
}
/* 2026-12-03 手动发布制：本机改动不再自动推云端。
   _pubHash[key] = 上次与云端一致时的内容哈希（发布成功 / 拉取后登记）。
   本机当前值与 _pubHash 不一致 =「本机有未发布改动」，用于：①状态胶囊提示 ②拉取时保护不被覆盖。 */
function localDirty(key){
  const base=_pubHash[key]; if(base===undefined) return false;   /* 尚无基线（未连过云端）不算脏 */
  const arr=cloudAllKeys(), it=arr.filter(x=>x.k===key)[0];
  if(!it) return false;
  let val; try{ val=it.get(); }catch(e){ return false; }
  if(val==null) return false;
  return cloudHash(val)!==base;
}
function anyLocalDirty(){ return cloudAllKeys().some(it=>localDirty(it.k)); }
/* 读取某 key 的云端 JSON（不存在返回 null；任意失败静默回退） */
async function cloudGet(key){
  const b=cloudBase(); if(!b) return null;
  const path=key+".json";
  try{
    const r=await ghFetch(`https://api.github.com/repos/${b.repo}/contents/${encodeURIComponent(path)}?ref=${b.branch}&t=${Date.now()}`,{headers:{Authorization:`Bearer ${cloudTok()}`,Accept:"application/vnd.github+json"}});  /* §三 1/2：t=破缓存 + no-store */
    if(r.status===404) return null;
    if(!r.ok) return null;
    const j=await r.json();
    if(j&&j.sha) _shaCache[_shaKey(b.repo,b.branch,path)]={sha:j.sha,updated:(j.commit&&j.commit.committer&&j.commit.committer.date)||null};   /* GET 顺带存 sha+修改时间（供冲突检测） */
    if(j&&j.content){ try{ return JSON.parse(b64ToUtf8(j.content)); }catch(e){ return null; } }
    return null;
  }catch(e){ return null; }
}
/* 写入某 key 的云端 JSON：冲突防护 + 离线兜底 + sha 乐观锁 + 409 重试。
   opts.auto=true 表示自动发布（遇冲突不弹窗、不覆盖、仅标记） */
async function cloudSet(key,val,opts){
  opts=opts||{};
  const b=cloudBase(); if(!b) throw new Error("云端未启用");
  const path=key+".json";
  const content=utf8ToB64(JSON.stringify(val));
  const sk=_shaKey(b.repo,b.branch,path);
  setSync("sync");
  /* 1) 取云端头部：判断离线 / 服务端异常 / 是否存在 / 当前 sha 与最后修改时间 */
  const head=await cloudHead(key);
  if(head.offline){ enqueue(key,val); setSync("fail","网络不通，已加入待发队列"); throw new Error("离线，已排队稍后自动发送"); }
  if(head.err){ enqueue(key,val); setSync("fail","云端返回异常，已加入待发队列"); throw new Error("云端异常，已排队"); }
  /* 2) 冲突检测：自上次拉取以来云端是否被他人改动（sha 不一致） */
  if(_pullSha[key] && head.sha && _pullSha[key]!==head.sha){
    _conflicts.add(key);   /* 标记该模块存在未解决冲突 */
    if(opts.auto){ setSync("conflict"); throw new Error("云端有他人改动，已跳过自动发布"); }
    const when=head.updated?("于 "+fmtTime(head.updated)):"此前";
    const ok=await cfmWait("☁ 云端内容已在 "+when+" 被其他人修改。\n继续发布将覆盖对方的改动。\n\n点「确定」覆盖对方，点「取消」先拉取最新再手动处理。");
    if(!ok){ setSync("conflict"); cloudPull(); throw new Error("已取消：已拉取云端最新，请在此基础上手动处理"); }
  }
  /* 3) PUT + sha 乐观锁 + 409 重试（文档 §三 3/4/5） */
  for(let attempt=0;attempt<3;attempt++){
    const body={message:`update ${path} @ ${Date.now()}`,content,branch:b.branch};
    if(head.sha) body.sha=head.sha;
    let r;
    try{
      r=await ghFetch(`https://api.github.com/repos/${b.repo}/contents/${encodeURIComponent(path)}`,{method:"PUT",headers:{Authorization:`Bearer ${cloudTok()}`,Accept:"application/vnd.github+json","Content-Type":"application/json"},body:JSON.stringify(body)});
    }catch(e){ enqueue(key,val); setSync("fail","网络断开，已加入待发队列"); throw new Error("离线，已排队稍后自动发送"); }
    if(r.ok){ const j=await r.json(); if(j&&j.content&&j.content.sha){ _shaCache[sk]={sha:j.content.sha,updated:new Date().toISOString()}; _pullSha[key]=j.content.sha; _pubHash[key]=cloudHash(val); _conflicts.delete(key); } setSync("ok"); return true; }
    if(r.status===409){
      const h2=await cloudHead(key);
      if(h2.offline){ enqueue(key,val); setSync("fail","网络断开，已加入待发队列"); throw new Error("离线，已排队稍后自动发送"); }
      head=h2; continue;
    }
    enqueue(key,val); throw new Error("发布失败("+r.status+")");
  }
  enqueue(key,val); throw new Error("发布失败(乐观锁重试超限)");
}
function cloudSeatKey(){ return (CLOUD&&CLOUD.keys)?(String(CLS).indexOf("8")>=0?CLOUD.keys.seat8:CLOUD.keys.seat16):null; }
function cloudTtKey(){ return (CLOUD&&CLOUD.keys)?(String(CLS).indexOf("8")>=0?CLOUD.keys.tt8:CLOUD.keys.tt16):null; }
function cloudSchedKey(){ return (CLOUD&&CLOUD.keys)?CLOUD.keys.sched:null; }
/* ---------- 发布历史：GitHub 每次发布=一次 commit，天然形成可回退的版本链 ----------
   与云同步同一仓库同一 key 文件，不新增任何存储/权限；仅用 Contents API 的 commits 列表 + 按 sha 取内容。
   界面只显示最近 HIST_LIMIT 个版本（用户要求「留五个版本」），云端 commit 历史不删、作安全兜底。 */
const HIST_LIMIT=5;
async function cloudHistory(key){
  const b=cloudBase(); if(!b) return [];
  try{
    const r=await ghFetch(`https://api.github.com/repos/${b.repo}/commits?path=${encodeURIComponent(key+".json")}&ref=${b.branch}&per_page=${HIST_LIMIT}&t=${Date.now()}`,{headers:{Authorization:`Bearer ${cloudTok()}`,Accept:"application/vnd.github+json"}});
    if(!r.ok) return [];
    const arr=await r.json(); if(!Array.isArray(arr)) return [];
    return arr.slice(0,HIST_LIMIT).map(c=>{
      const msg=(c.commit&&c.commit.message)||"";
      const m=msg.match(/@\s*(\d{10,15})/);                    /* 发布时 message=update <path> @ <毫秒时间戳>，比 committer.date 更贴近本机发布时刻 */
      const ts=m?Number(m[1]):Date.parse((c.commit&&c.commit.committer&&c.commit.committer.date)||"");
      return {sha:c.sha, ts:ts||Date.now(), date:(c.commit&&c.commit.committer&&c.commit.committer.date)||""};
    });
  }catch(e){ return []; }
}
/* 按 commit sha 取该文件当时的完整内容（oldest→newest 均可，云端权威源） */
async function cloudGetAt(key,sha){
  const b=cloudBase(); if(!b||!sha) return null;
  try{
    const r=await ghFetch(`https://api.github.com/repos/${b.repo}/contents/${encodeURIComponent(key+".json")}?ref=${encodeURIComponent(sha)}&t=${Date.now()}`,{headers:{Authorization:`Bearer ${cloudTok()}`,Accept:"application/vnd.github+json"}});
    if(!r.ok) return null;
    const j=await r.json();
    if(j&&j.content){ try{ return JSON.parse(b64ToUtf8(j.content)); }catch(e){ return null; } }
    return null;
  }catch(e){ return null; }
}
let HIST_KIND="seat";       /* seat | tt */
let HIST_ROWS=[];           /* 当前弹层展示的版本列表（最新在前） */
/* 历史课表规整：旧版本可能缺晚自习等新节次，补齐为 null 而非被 getTT 判「结构落后」打回内置初始；
   已有节次原样保留（即那一版的内容），缺失格显示「—」。 */
function normalizeHistTt(v){
  const days=TT_DAYS.slice(), periods=TT_PERIODS.slice(), grid={};
  days.forEach(d=>{ grid[d]={}; periods.forEach(p=>{ grid[d][p]=(v.grid&&v.grid[d]&&(p in v.grid[d]))?v.grid[d][p]:null; }); });
  return {days,periods,grid};
}
function histTime(ts){ try{const d=new Date(ts),p=n=>String(n).padStart(2,"0");
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+" "+p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());
}catch(e){return "";} }
function closeHistory(){ const m=document.getElementById("historyModal"); if(m)m.classList.remove("show"); closePreview(); }
/* 预览历史版本内容（只读）：拉该版完整数据 → 生成缩略图，不触碰任何本机状态。
   座位用精简格子（姓名+层次色+性别角标），课表用紧凑表格；均不依赖 SEAT_WORK/编辑态。 */
function histPreviewSeatHTML(v){
  if(!v||!v.rows||!v.front) return '<div class="hp-empty">该版本座位数据缺失</div>';
  const gm=v.gender||{};
  const gbadge=nm=>{ const g=gm[nm]||genderGuess(nm);
    return g==="f"?'<span class="hp-g" style="color:#db2777">♀</span>':g==="m"?'<span class="hp-g" style="color:#1d4ed8">♂</span>':''; };
  const cell=nm=>{
    if(!nm||nm==="空座") return '<div class="hpc hpe">空</div>';
    const s=byN(nm); const bg=s?eC(s.e):"#fff";
    return `<div class="hpc" style="background:${bg}">${nm}${gbadge(nm)}</div>`;
  };
  let h='<div class="hp-seat">';
  /* 与真实座位表教师视角一致：先各排（第7排→第1排），讲台在下方居中 */
  (v.rows||[]).forEach(r=>{
    h+=`<div class="hpl">${r[0]||""}</div>`;
    for(let c=1;c<=9;c++) h+=cell(r[c]);
  });
  h+=`<div class="hpl" style="background:transparent;border:none"></div>${cell(v.front[0])}<div class="hps">讲 台</div>${cell(v.front[1])}`;
  h+='</div>';
  return h;
}
function histPreviewTtHTML(v){
  if(!v||!v.grid||!v.days||!v.periods) return '<div class="hp-empty">该版本课表数据缺失</div>';
  const days=v.days, periods=v.periods, grid=v.grid;
  let h='<table class="hp-tt"><tr><th></th>'+days.map(d=>`<th>${d}</th>`).join("")+'</tr>';
  periods.forEach(p=>{
    h+=`<tr><td class="hpr">${p}</td>`;
    days.forEach(d=>{
      const c=grid[d]&&grid[d][p];
      if(c&&c.subj) h+=`<td class="hpc" style="background:${SCOL[c.subj]||"#94a3b8"}">${c.subj}</td>`;
      else h+='<td style="color:#cbd5e1">—</td>';
    });
    h+='</tr>';
  });
  return h+'</table>';
}
async function previewHistory(i){
  const v=HIST_ROWS[i]; if(!v) return;
  const isTT=HIST_KIND==="tt", key=isTT?cloudTtKey():cloudSeatKey();
  const box=document.getElementById("histPreview");
  box.innerHTML='<div class="hp-view"><div class="hp-hd"><b>👁 预览中…</b></div><div class="hp-empty">正在读取该版本内容…</div></div>';
  const val=await cloudGetAt(key,v.sha);
  if(!val){ box.innerHTML='<div class="hp-view"><div class="hp-hd"><b>👁 预览</b><button onclick="closePreview()">收起 ✕</button></div><div class="hp-empty">❌ 读取失败，请重试</div></div>'; return; }
  const body=isTT?histPreviewTtHTML(val):histPreviewSeatHTML(val);
  box.innerHTML=`<div class="hp-view"><div class="hp-hd"><div class="ht"><b>👁 预览 · V${HIST_ROWS.length-i} · 只读</b><span class="sub">${histTime(v.ts)}</span></div><button onclick="closePreview()">收起 ✕</button></div>${body}</div>`;
  box.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function closePreview(){ const b=document.getElementById("histPreview"); if(b)b.innerHTML=""; }
/* 打开发布历史弹层：kind=seat 座位表 / tt 课表。仅教师端、云端启用时有内容 */
async function openHistory(kind){
  HIST_KIND=(kind==="tt")?"tt":"seat";
  const isTT=HIST_KIND==="tt";
  document.getElementById("histTitle").textContent=isTT?"课表":"座位表";
  document.getElementById("histNote").textContent="选一个版本，点「恢复到此版」即刻同步全班；只显示最近 5 个。👁 预览为只读查看。";
  document.getElementById("histBuiltin").innerHTML=`<button onclick="restoreBuiltin()">↺ 恢复内置初始${isTT?"课表":"座位"}版</button>`;
  closePreview();   /* 清掉上一次的预览残留：否则课表历史会显示座位表预览 */
  const list=document.getElementById("histList");
  list.innerHTML='<div class="hist-loading">正在读取发布历史…</div>';
  document.getElementById("historyModal").classList.add("show");
  const key=isTT?cloudTtKey():cloudSeatKey();
  if(!key||!cloudBase()){ HIST_ROWS=[]; list.innerHTML='<div class="hist-empty">云端未启用，本机没有发布历史。发布到云端后这里会列出所有版本。</div>'; return; }
  const arr=(await cloudHistory(key)).slice(0,HIST_LIMIT); HIST_ROWS=arr;   /* 双重截断：即便数据源返回全部也只显示最近5个 */
  if(!arr.length){ list.innerHTML='<div class="hist-empty">还没有发布过任何版本。点「☁ 发布到云端」后就会出现第一个版本。</div>'; return; }
  const total=arr.length;
  list.innerHTML=arr.map((v,i)=>{
    const no=total-i, cur=i===0;
    return `<div class="hist-item${cur?" cur":""}">
      <div class="hist-ver">V${no}</div>
      <div class="hist-meta">
        <div class="t">${histTime(v.ts)}</div>
        <div class="s">${cur?'<span class="hist-tag cur">✓ 当前云端版本</span>':""}<span class="hist-tag">${isTT?"课表":"座位"}</span><span>${no===1?"首次发布":"第 "+no+" 版"}</span></div>
      </div>
      <div class="hist-actions">
        <button class="hist-btn preview" onclick="previewHistory(${i})">👁 预览</button>
        ${cur?'<button class="hist-btn" disabled>已是当前</button>':`<button class="hist-btn" onclick="restoreHistory(${i})">恢复到此版</button>`}
      </div>
    </div>`;
  }).join("");
}
/* 恢复历史版本：拉该版内容 → 同步云端（全班切换）→ 本机同步 → 关弹层。
   只读预览已由 previewHistory 提供，故不需要试用态。 */
async function restoreHistory(i){
  const v=HIST_ROWS[i]; if(!v){ pubToast("该版本不存在",false); return; }
  const no=HIST_ROWS.length-i;
  const isTT=HIST_KIND==="tt", key=isTT?cloudTtKey():cloudSeatKey();
  if(!key){ pubToast("本班无云端配置",false); return; }
  const dirtyWarn=localDirty(key)?"\n⚠ 你本机有尚未发布的调整，恢复后会被丢弃。":"";
  if(!await cfmWait("确定把全班切换到 V"+no+"（"+histTime(v.ts)+"）？\n当前版本会被覆盖，但历史版本仍保留在列表中。"+dirtyWarn)) return;
  pubToast("☁ 正在读取并恢复 V"+no+"…");
  let val=await cloudGetAt(key,v.sha);
  if(!val){ pubToast("❌ 读取该版本失败，请重试",false); return; }
  const good=isTT?(val.grid&&val.days&&val.periods):(val.rows&&val.front);
  if(!good){ pubToast("❌ 该版本数据格式异常，未恢复",false); return; }
  if(isTT) val=normalizeHistTt(val);
  else{
    val=cloneSeat(val);
    /* 性别是老师逐人补录的长期属性，不随座位历史版回退而丢失（内置版 restoreBuiltin 同口径） */
    const gmap=(SEAT_WORK&&SEAT_WORK.gender)?SEAT_WORK.gender:null;
    if(gmap&&Object.keys(gmap).length) val.gender=Object.assign({},val.gender||{},gmap);
  }
  try{ await cloudSet(key,val); }
  catch(e){ pubToast("⚠ 恢复失败，云端未改动："+(e&&e.message||e),false); return; }
  applyRestoreVal(isTT,val);
  closeHistory(); refresh();
  pubToast("✅ 已恢复 V"+no+" 并同步全班",true);
}
/* 恢复内置初始版：同样直接同步云端，不留试用态 */
async function restoreBuiltin(){
  const isTT=HIST_KIND==="tt", key=isTT?cloudTtKey():cloudSeatKey();
  if(!key){ pubToast("本班无云端配置",false); return; }
  const dirtyWarn=localDirty(key)?"\n⚠ 你本机有尚未发布的调整，恢复后会被丢弃。":"";
  if(!await cfmWait("确定把全班恢复到内置初始"+(isTT?"课表":"座位")+"版？\n当前版本会被覆盖，但历史版本仍保留在列表中。"+dirtyWarn)) return;
  let val;
  if(isTT){ val=JSON.parse(JSON.stringify(DATA.meta.tt||ttDefault())); }
  else{
    const gmap=(SEAT_WORK&&SEAT_WORK.gender)?SEAT_WORK.gender:null;
    val=cloneSeat(DATA.seat); if(gmap) val.gender=gmap;
  }
  try{ await cloudSet(key,val); }
  catch(e){ pubToast("⚠ 恢复失败，云端未改动："+(e&&e.message||e),false); return; }
  applyRestoreVal(isTT,val);
  closeHistory(); refresh();
  pubToast("✅ 已恢复内置初始版并同步全班",true);
}
/* 恢复后同步本机：课表写 g16_tt，座位写 SEAT_WORK */
function applyRestoreVal(isTT,val){
  if(isTT){ LSset("g16_tt",val); }
  else{ SEAT_WORK=cloneSeat(val); SEAT_SEL=null; SEAT_MODE="view"; saveSeatToLS(); }
}
/* 发布到云端：不再需要口令，任何人改动即可直接同步（冲突时由 cloudSet 提示是否覆盖） */
async function publishSeat(){
  const key=cloudSeatKey(); if(!key){pubToast("本班无云端座位配置",false);return;}
  if(!await cfmWait("⚠ 提醒：座位表发布后全班实时可见，确定发布到云端？")){ pubToast("已取消，未发布"); return; }
  pubToast("☁ 正在发布座位表…");
  try{ await cloudSet(key,seatData()); saveSeatToLS(); pubToast("✅ 座位表已发布到云端（全班实时同步）",true); }
  catch(e){ pubToast("❌ 发布失败："+(e&&e.message||e),false); }
}
async function publishTt(){
  const key=cloudTtKey(); if(!key){pubToast("本班无云端课表配置",false);return;}
  const t=getTT();
  if(!await cfmWait("⚠ 提醒：课表发布后全班实时可见，确定发布到云端？")){ pubToast("已取消，未发布"); return; }
  pubToast("☁ 正在发布课表…");
  try{ await cloudSet(key,t); LSset("g16_tt",t); pubToast("✅ 课表已发布到云端（全班实时同步）",true); }
  catch(e){ pubToast("❌ 发布失败："+(e&&e.message||e),false); }
}
async function publishSched(val){
  const key=cloudSchedKey(); if(!key){pubToast("本班无云端作息配置",false);return;}
  if(!await cfmWait("⚠ 提醒：作息表发布后全班实时可见，确定发布到云端？")){ pubToast("已取消，未发布"); return; }
  pubToast("☁ 正在发布作息表…");
  try{ await cloudSet(key,val); SCHED_WORK=val; LSset("g16_sched",val); pubToast("✅ 作息表已发布到云端（全班实时同步）",true); refresh(); }
  catch(e){ pubToast("❌ 发布失败："+(e&&e.message||e),false); }
}
/* 记录类模块（作业/积分/培优/谈心/抽背/备忘录/待办）保持本机存储，不进入云端（隐私保护） */
/* 拉取后登记基线（冲突检测用）：记录云端 sha + 本机已发布哈希，使自动发布不会立刻回传 */
function _syncMeta(key,val){
  const b=cloudBase(); if(!b)return;
  const c=_shaCache[_shaKey(b.repo,b.branch,key+".json")];
  if(c&&c.sha)_pullSha[key]=c.sha;
  _pubHash[key]=cloudHash(val); _conflicts.delete(key);   /* 刚拉取最新，冲突基线刷新，解除该模块冲突标记 */
}
/* 启动拉取 + 多端同步：优先云端，失败回退本地缓存/内置种子；定时与聚焦时重拉 */
async function _doPull(force){
  const b=cloudBase(); if(!b) return;
  try{
    /* 手动发布制：本机有未发布改动的模块跳过拉取覆盖，避免 60s 轮询把草稿冲掉；
       干净的模块照常拉取。force=true 仅用于冲突确认后「采用云端为准」——用户已明确同意放弃本机改动。 */
    const sk=cloudSeatKey();
    if(sk){ const v=await cloudGet(sk); if(v&&(force||!localDirty(sk))){ SEAT_WORK=cloneSeat(v); saveSeatToLS(); _syncMeta(sk,v); if(CUR==="st")refresh(); } }
    const tk=cloudTtKey();
    if(tk){ const v=await cloudGet(tk); if(v&&(force||!localDirty(tk))){ LSset("g16_tt",v); _syncMeta(tk,v); if(CUR==="tt")refresh(); } }
    const zk=cloudSchedKey();
    if(zk){ const v=await cloudGet(zk); if(v&&v.groups&&(force||!localDirty(zk))){ SCHED_WORK=v; LSset("g16_sched",v); _syncMeta(zk,v); if(CUR==="zx")refresh(); } }
    setSync("ok");
  }catch(e){ setSync("fail","拉取失败："+(e&&e.message||e)); }
}
/* 拉取合并锁：cloudPull 有启动/定时/可见/联网/重试/冲突取消 6 个触发源，
   叠加时会重复拉取并交错写 _pullSha/SEAT_WORK。在途则复用同一 Promise 去重，
   finally 释放保证异常不常驻；释放时若有待拉取请求则补拉一次（coalesce）。 */
let _pullPromise=null, _forceQueued=false;
function cloudPull(force){
  /* 在途复用：普通拉取合并；强制拉取（用户确认采用云端）不能吞掉——排队等在途结束后补拉。 */
  if(_pullPromise){
    if(force) _forceQueued=true;
    return _pullPromise;
  }
  _pullPromise=_doPull(force).finally(()=>{
    _pullPromise=null;
    if(_forceQueued){ _forceQueued=false; cloudPull(true); }   /* 补拉强制版，确保脏模块被覆盖 */
  });
  return _pullPromise;
}
/* 作息管理：弹出 JSON 编辑器（结构清晰，班主任可直接改名称/时间后发布） */
function openZx(){
  const sc=SCHED_WORK||(DATA.meta&&DATA.meta.sched)||null;
  if(!sc){toast("暂无作息数据");return;}
  document.getElementById("zxJson").value=JSON.stringify(sc,null,2);
  document.getElementById("zxModal").classList.add("show");
}
function closeZx(){ const m=document.getElementById("zxModal"); if(m)m.classList.remove("show"); }
function saveZx(){
  let v; try{ v=JSON.parse(document.getElementById("zxJson").value); }catch(e){ toast("❌ JSON 格式有误，请检查"); return; }
  if(!v||!v.groups||!v.groups.length){ toast("❌ 缺少 groups 结构"); return; }
  closeZx(); publishSched(v);
}

/* 头部信息：班级 chip + 当前日期 + 距高考倒计时（每分钟刷新） */
function getNextGK(){const n=new Date();let g=new Date(n.getFullYear(),5,7);if(g<n)g=new Date(n.getFullYear()+1,5,7);return g;}
function renderHeaderInfo(){
  const s=EX().stats;
  document.getElementById("hSub").innerHTML=`<span class="hchip">👥 ${s.n}人</span><span class="hchip">📊 ${CUR_EXAM}</span><span id="syncChip" class="hchip sync-chip" style="display:none"></span>`;
  renderSyncBar();   /* 同步胶囊随头部信息一同刷新 */
  const n=new Date(),wk=["日","一","二","三","四","五","六"][n.getDay()];
  const d=Math.max(0,Math.ceil((getNextGK()-n)/86400000));
  document.getElementById("hDate").innerHTML=`<div class="hd-d1">${n.getMonth()+1}月${n.getDate()}日 周${wk}</div><div class="hd-d2">⏳高考 <b>${d}</b> 天</div>`;
}
/* 把考试条当前项滚入可视区：手机端11场考试横滑1037px，当前考试(如『期中考试』在末位)首屏完全不可见，
   老师打开首页看到的却是一年前的高二旧考试。首屏/切考试/切视图都调用；全展开(宽屏)时条件不满足自然不动。
   左对齐留36px余量，避免左侧渐隐提示压住标签。 */
function scrollExamIntoView(){
  const eb=document.getElementById("examBar"); if(!eb||!eb.clientWidth)return;
  const onb=eb.querySelector("button.on"); if(!onb)return;
  const padL=36;
  if(onb.offsetLeft<eb.scrollLeft+padL||onb.offsetLeft+onb.offsetWidth>eb.scrollLeft+eb.clientWidth){
    eb.scrollLeft=Math.max(0,onb.offsetLeft-padL);
  }
}
function setExam(name){CUR_EXAM=name;go(CUR);scrollExamIntoView();}
function renderExamBar(){
  const el=document.getElementById("examBar");
  el.innerHTML=DATA.meta.examOrder.map(n=>`<button data-e="${n}" onclick="setExam('${n}')">${n}</button>`).join("");
  refreshExamUI();
  scrollExamIntoView();  /* 首屏即定位当前考试（原首屏不滚导致手机端只看到旧考试） */
}
function refreshExamUI(){
  renderHeaderInfo();
  const eb=document.getElementById("examBar");
  document.querySelectorAll("#examBar button").forEach(b=>b.classList.toggle("on",b.dataset.e===CUR_EXAM));
}
const VIEWS={ov:vOverview,sc:vScores,hs:vHist,pf:vProfile,py:vPeiyou,wk:vWeak,st:vSeat,sj:vSubject,rp:vReport,tr:vTrend,roll:vRoll,rand:vRandomRoll,rd:vReading,hw:vHomework,pt:vPoints,chat:vChat,disc:vDiscipline,rec:vRecite,duty:vDuty,tt:vTimetable,we:vWeekend,zx:vZuoxi,memo:vMemo,todo:vTodo,backup:vBackup,tg:vTargets};
function decoH3(){
  const EMO=/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}\u{203C}\u{2049}\u{2122}\u{2139}\u{24C2}\u{3030}\u{303D}\u{3297}\u{3299}\u{2B50}\u{2728}\u{2757}]+/u;
  document.querySelectorAll("#app h3").forEach(h=>{
    if(h.querySelector(":scope > .h-ico"))return;
    const ch=h.firstChild;
    if(ch&&ch.nodeType===3){
      const t=ch.textContent, m=t.match(EMO);
      if(m&&m[0]){
        const em=m[0], span=document.createElement("span");
        span.className="h-ico"; span.textContent=em;
        h.insertBefore(span,ch);
        const rest=t.slice(em.length).replace(/^\s+/,"");
        if(rest) span.after(document.createTextNode(rest));
        ch.remove();
      }
    }
  });
}

function go(t){
  closeHistory();  /* 切页即关历史弹层，避免座位/课表预览串页 */
  if(t!=="rd"&&typeof rdFullClose==="function")rdFullClose();  /* 离开早读页即关全屏投屏层 */
  if(typeof rdUndoHide==="function"){RD_CLEAR_UNDO=null;rdUndoHide();}  /* 切视图即收起清空撤销条 */
  if(ZX_TIMER){clearInterval(ZX_TIMER);ZX_TIMER=null;}  /* 离开作息页即停定时器 */
  if(TT_TIMER){clearInterval(TT_TIMER);TT_TIMER=null;}  /* 离开课表页即停定时器 */
  if(PARENT&&t!=="pf"){t="pf";toast("家长版仅支持查询孩子成绩");}  /* 家长版锁定：只能查一生一档 */
  if(LOCK_STU&&CUR_STU&&CUR_STU!==LOCK_STU){CUR_STU=LOCK_STU;}  /* 本机绑定锁定：任何人尝试跳到别的学生都拉回本人 */
  /* 家长锁定生可能是转学生（不在当前考试名单）：切到他实际有成绩的最近一场，
     否则 vProfile 的 byN(CUR_STU) 落空→回落查询输入框，与「锁定态不渲染输入框」相悖且查不到成绩。 */
  if(PARENT&&LOCK_STU&&!byN(LOCK_STU)){
    const hit=[...DATA.meta.examOrder].reverse().find(e=>(DATA.exams[e].students||[]).some(s=>s.n===LOCK_STU));
    if(hit)CUR_EXAM=hit;
  }
  CUR=t; CUR_TAB=TAB_OF[t];
  document.querySelectorAll("#tabbar button").forEach(b=>b.classList.toggle("on",b.dataset.tab===CUR_TAB));
  refreshExamUI();
  scrollExamIntoView();  /* 切视图后保持当前考试可见（手机端考试条首屏/切换都定位） */
  const items=TABS.find(x=>x.k===CUR_TAB).items;
  const sub=document.getElementById("subnav");
  if(items.length>1){sub.style.display="flex";sub.innerHTML=items.map(k=>`<button class="${k===CUR?'on':''}" onclick="go('${k}')">${FNAME[k]}</button>`).join("");const onb=sub.querySelector("button.on");if(onb){const padL=36;if(onb.offsetLeft<sub.scrollLeft||onb.offsetLeft+onb.offsetWidth>sub.scrollLeft+sub.clientWidth)sub.scrollLeft=Math.max(0,onb.offsetLeft-padL);}}
  else{sub.style.display="none";sub.innerHTML="";}
  const M=document.getElementById("main");
  if(ANIM_TIMER){clearTimeout(ANIM_TIMER);ANIM_TIMER=null;}
  M.classList.remove("anim");
  M.innerHTML=VIEWS[t]();
  M.classList.add("anim");                                    /* 入场动画仅在整视图切换时播放一次 */
  ANIM_TIMER=setTimeout(()=>{M.classList.remove("anim");ANIM_TIMER=null;},820);  /* 播完即摘除，时长覆盖 stagger 末位延迟 */
  if(t==="tt")setTimeout(ttDrawNow,60);
  if(t==="roll")setTimeout(SYNC_autoconn,60);
  if(t==="ov")setTimeout(loadWeather,30);
  flushCharts(false); setTimeout(()=>flushCharts(true),18);   /* 同步先绘保底，18ms 后按最终布局重绘 */
  M.scrollTop=0; window.scrollTo(0,0);
  M.dataset.view=t;
  bindAllDragScroll();
  decoH3();
  const MM=document.getElementById("main");   /* 视图切换一次性淡入（不依赖常驻 class，刷新重绘不会重播） */
  MM.style.animation="none"; void MM.offsetWidth; MM.style.animation="viewIn .22s var(--ease)";
  /* 成绩/历次总表：整视图固定、表格区内部滚动、表头冻结（手机+电脑通用） */
  document.body.classList.toggle("view-sc",t==="sc"||t==="hs");
  requestAnimationFrame(()=>{const h=document.querySelector("header");if(h)document.documentElement.style.setProperty("--hh",h.offsetHeight+"px");syncTabH();if(!(t==="sc"||t==="hs")){const M=document.getElementById("main");if(M)M.style.height="";}});
}
/* 触摸拖拽横向滚动兜底：iOS Safari / 微信 WebView 对 overflow-x:auto 嵌套容器偶发"滑不动"，
   这里用 touchmove 直接驱动 scrollLeft，只要触摸事件能到达容器就保证可横滑；
   仅在水平位移明显大于垂直时才接管（preventDefault），纵向滑动仍交给原生页面滚动，
   点击（位移<5px）不受影响。桌面端（无 touch 事件）不触发。 */
function bindDragScroll(el){
  if(!el||el.dataset.dragBound)return; el.dataset.dragBound="1";
  let down=false,sx=0,sy=0,sl=0,horiz=false;
  let target=0,lastX=0,lastT=0,vel=0,glideId=0;
  /* 直接同步赋值，取消 rAF 合批的一帧延迟——短距离横滑(如手机课表仅77px)时跟手顺滑，避免"拖泥带水" */
  const apply=()=>{ if(down) el.scrollLeft=target; };
  /* 轻量惯性：松手后按末速度衰减滚动，提升手感；速度足够小则停止 */
  const glide=()=>{
    glideId=0;
    if(down||Math.abs(vel)<0.02){ el.style.willChange=""; return; }
    target-=vel*16; vel*=0.94;
    el.scrollLeft=target;
    glideId=requestAnimationFrame(glide);
  };
  /* 触屏与鼠标/触控笔共用一套拖拽逻辑：start/move/end 只认坐标与时间 */
  const start=(x,y,ts)=>{
    if(glideId)cancelAnimationFrame(glideId),glideId=0;
    down=true;horiz=false;sx=x;sy=y;sl=el.scrollLeft;
    target=sl;lastX=x;lastT=ts;vel=0;
    el.style.willChange="scroll-position";   /* 拖拽期间开合成层，松手收回 */
  };
  const move=(x,y,ts,ev)=>{
    if(!down)return;
    const dx=x-sx, dy=y-sy;
    if(!horiz && Math.abs(dx)>Math.abs(dy) && Math.abs(dx)>5) horiz=true;
    if(horiz){
      target=sl-dx;
      if(ev.cancelable)ev.preventDefault();
      const dt=ts-lastT;
      if(dt>0) vel=(x-lastX)/dt;              /* px/ms，用于松手惯性 */
      lastX=x; lastT=ts;
      apply();                                /* 同步跟手 */
    }
  };
  const end=()=>{
    if(!down)return;
    if(horiz){ window._dragScrollEnd=Date.now(); }  /* 供全局抑制拖拽后的误点击 */
    down=false;
    if(horiz && Math.abs(vel)>0.1) glideId=requestAnimationFrame(glide);
    else el.style.willChange="";
  };
  /* --- 触屏：原生 touch 事件，真机必可横滑（iOS/微信 WebView 兜底） --- */
  el.addEventListener("touchstart",e=>{
    if(e.touches.length!==1)return;
    /* 与 pointerdown 一致：按钮/链接/输入框上的触摸不启动容器拖拽，
       否则手指在按钮上轻微横漂 >5px 就判横滑并 preventDefault，真实点击被吞。 */
    const t=e.target;
    if(t&&t.closest&&t.closest('button,a,input,textarea,select,[contenteditable="true"]'))return;
    start(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp);
  },{passive:true});
  el.addEventListener("touchmove",e=>{
    if(!down)return;
    move(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp,e);
  },{passive:false});
  el.addEventListener("touchend",end);
  el.addEventListener("touchcancel",end);
  /* --- 鼠标 / 触控笔：pointer 事件（过滤 touch，避免与上面重复驱动） --- */
  el.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch"||e.button!==0)return;
    const t=e.target;
    /* 座位编辑态：座位卡的拖拽/对调优先，容器不接管横滑 */
    if(t&&t.closest&&t.closest('.seat[data-pos]')&&typeof SEAT_MODE!=="undefined"&&SEAT_MODE==="edit")return;
    /* 按钮/链接/输入框等交互元素不拦截，保证点击与编辑正常 */
    if(t&&t.closest&&t.closest('button,a,input,textarea,select,[contenteditable="true"]'))return;
    start(e.clientX,e.clientY,e.timeStamp);
    /* 松开可能发生在容器外，用 window 兜底结束，避免 down 卡住 */
    window.addEventListener("pointerup",end,{once:true});
    window.addEventListener("pointercancel",end,{once:true});
  },{passive:true});
  el.addEventListener("pointermove",e=>{
    if(e.pointerType==="touch")return;
    move(e.clientX,e.clientY,e.timeStamp,e);
  },{passive:false});
  /* 拖拽期间禁止原生图片/文字拖拽干扰 */
  el.addEventListener("dragstart",e=>{ if(down)e.preventDefault(); });
}
function bindAllDragScroll(){
  document.querySelectorAll(".seat-scroll,.tt-wrap,.tbl-wrap,.hs-wrap,#examBar,#subnav,.hs-chips").forEach(bindDragScroll);
  document.querySelectorAll(".seat-scroll,.tt-wrap,.tbl-wrap,.hs-wrap").forEach(bindScrollHint);
  document.querySelectorAll(".tbl-wrap,.hs-wrap,.seat-scroll,.tt-wrap").forEach(el=>bindScrollFade(el,false));
  document.querySelectorAll("#examBar,#subnav,.hs-chips").forEach(el=>bindScrollFade(el,true));
}
/* 可横滑容器右/左缘渐隐遮罩：内容溢出时显示，随滚动实时增减。遮罩挂在「不滚动」的父级上，
   用 el 的 offset 对齐到滚动容器自身的可视右/左缘（而非父级边缘），保证渐隐覆盖在真实内容区。 */
function bindScrollFade(el,dark){
  if(el.dataset.fadeBound)return; el.dataset.fadeBound="1";
  const host=el.parentElement; if(!host)return;
  const hcs=getComputedStyle(host); if(hcs.position==="static")host.style.position="relative";
  const r=document.createElement("div"); r.className="sc-fade sc-fade-r"+(dark?" onDark":"");
  const l=document.createElement("div"); l.className="sc-fade sc-fade-l"+(dark?" onDark":"");
  host.appendChild(r); host.appendChild(l);
  const W=50;
  /* 沿 offsetParent 链累加 offsetTop/offsetLeft，得到 el 相对 host 的精确偏移（免疫 offsetParent 错配与 CSS transform） */
  const offWithin=(c,a)=>{let top=0,left=0,n=c;while(n&&n!==a){top+=n.offsetTop;left+=n.offsetLeft;n=n.offsetParent;}return{top,left};};
  const place=()=>{const h=el.offsetHeight;
    const th=el.querySelector("thead");
    const off=offWithin(el,host);
    let top0=off.top, hgt=h;
    if(th&&th.offsetHeight){ const to=offWithin(th,host); top0=to.top+th.offsetHeight; const thBotInEl=(to.top+th.offsetHeight)-off.top+2; hgt=Math.max(0,h-thBotInEl); }   /* 浮标精确从表头底边之下开始，绝不上压表头/排序下拉 */
    const left=off.left+el.clientWidth-W, rightEdge=off.left;
    r.style.top=top0+"px"; r.style.left=left+"px"; r.style.width=W+"px"; r.style.height=hgt+"px";
    l.style.top=top0+"px"; l.style.left=rightEdge+"px"; l.style.width=W+"px"; l.style.height=hgt+"px";};
  const upd=()=>{const max=el.scrollWidth-el.clientWidth,x=el.scrollLeft; r.classList.toggle("show",x<max-1); l.classList.toggle("show",x>1);};
  place(); upd();
  el.addEventListener("scroll",upd,{passive:true});
  if(window.ResizeObserver){const ro=new ResizeObserver(()=>{place();upd();}); ro.observe(el); ro.observe(host);}
  requestAnimationFrame(place); setTimeout(place,320);   /* 入场动画/字体就绪后再校准一次 */
}
/* 可横滑容器：内容溢出时在所属卡片内注入轻量滑动提示（沿用成绩表 .scroll-tip 样式；仅可滑时显示） */
function bindScrollHint(el){
  if(el.dataset.hintBound)return; el.dataset.hintBound="1";
  if(el.scrollWidth-el.clientWidth<=0)return;
  const card=el.closest(".card,.panel"); if(!card||card.querySelector(":scope > .scroll-tip"))return;
  const txt=el.classList.contains("seat-scroll")?"← 左右滑动查看完整座位表 →"
           :el.classList.contains("tt-wrap")?"← 左右滑动查看完整课表 →"
           :el.classList.contains("hs-wrap")?"← 左右滑动查看完整总表 →"
           :"← 左右滑动查看全部列 →";
  const tip=document.createElement("div"); tip.className="scroll-tip"; tip.textContent=txt;
  card.appendChild(tip);
}
/* 功能内点击：只刷新内容、保持滚动位置，页面不跳动 */
/* CHARTS 缓存随每次重渲染清理：旧 canvas 在 innerHTML 替换后已脱离 DOM，
   若不清除会持续驻留 map（阻止 GC、resize 时还遍历死对象）→ 长时间使用内存只增不降。
   在绘制前清空，再由本次 regDraw 重新登记当前视图的 canvas，确保只保留活对象。 */
function flushCharts(final){CHARTS.clear();PENDING.forEach(f=>{try{f();}catch(e){}});if(final)PENDING.length=0;}
/* 模块内重绘：不播入场动画、不回顶、保留焦点与光标。
   背景：.anim 曾常驻 #main，导致每次 innerHTML 重建都让全部 .card 重播 0.3s 上浮动画（填写时"晃动"）。 */
let ANIM_TIMER=null;
/* SW 自动 reload 的草稿保护：只存「用户真正改过」的输入（对比 defaultValue / 初始选项），
   避免把日期框、下拉默认项等整页都存下来；恢复后立即删除暂存键，不跨会话残留。 */
const _DRAFT_KEY=()=>_PB_KEY.replace('pbind','reloadDraft');   /* g16_/g8_ 前缀自动跟随班级 */
function captureReloadDraft(){
  try{
    const M=document.getElementById("main");if(!M)return;
    const val=[],view=CUR||"";
    M.querySelectorAll("input,textarea,select").forEach(el=>{
      if(!el.id)return;
      if(el.tagName==="SELECT"){ if(el.selectedIndex!==(el.dataset.defIdx!==undefined?+el.dataset.defIdx:0)) val.push({id:el.id,t:"s",v:el.selectedIndex}); }
      else if(el.type==="checkbox"){ if(el.checked!==!!el.dataset.defCk) val.push({id:el.id,t:"c",v:el.checked}); }
      else if(el.type==="date"){ if(el.value!==todayStr()) val.push({id:el.id,t:"v",v:el.value}); }
      else if(el.value&&el.value!==(el.dataset.defVal||"")) val.push({id:el.id,t:"v",v:el.value});
    });
    if(val.length)LSset(_DRAFT_KEY(),{view,val,ts:Date.now()});
  }catch(e){}
}
function restoreReloadDraft(){
  if(PARENT)return;  /* 家长版无 SW、不产生草稿，避免残留键把无关输入写回查询页 */
  try{
    const d=LS(_DRAFT_KEY(),null); if(!d||!Array.isArray(d.val)||!d.val.length)return;
    /* 只恢复 5 分钟内的草稿，避免上次异常退出的陈旧内容覆盖本次新会话 */
    if(Date.now()-(d.ts||0)>5*60*1000){localStorage.removeItem(_DRAFT_KEY());return;}
    if(d.view&&d.view!==CUR)go(d.view);
    d.val.forEach(x=>{
      const el=document.getElementById(x.id);if(!el)return;
      try{
        if(x.t==="s"&&el.tagName==="SELECT"&&x.v<el.options.length)el.selectedIndex=x.v;
        else if(x.t==="c"&&el.type==="checkbox")el.checked=!!x.v;
        else if(x.t==="v")el.value=x.v;
      }catch(e){}
    });
    localStorage.removeItem(_DRAFT_KEY());
  }catch(e){}
}
function refresh(){
  /* 中文组词进行中：决不做整页 innerHTML 重建——输入框会被替换，导致组词打断、光标丢失、页面乱跳。
     仅刷新标签角标后返回；组词结束后 compositionend 会触发对应输入框的实时筛选。 */
  if(_COMPOSING){ try{renderTabBadges();}catch(e){} return; }
  const M=document.getElementById("main"), y=window.scrollY;
  const ae=document.activeElement;
  const all=[...M.querySelectorAll("input,textarea,select")], idx=all.indexOf(ae);
  /* 快照所有输入框的值：很多模块（作业/积分/谈话/抽背/备忘/待办）的草稿只存在 DOM 里，
     同页按钮（如『部分同学』『全部已交』）触发 refresh 重建 innerHTML 会清空正在输入的内容。
     仅保焦点/选区不够，必须连 value 一起还原，否则老师以为『手滑没输上』。 */
  const _valSnap=all.map(el=>{
    try{ return {v:(el.tagName==="SELECT")?undefined:el.value, si:(el.tagName==="SELECT")?el.selectedIndex:undefined,
                 c:(el.tagName==="INPUT"&&el.type==="checkbox")?el.checked:undefined}; }catch(e){ return null; }
  });
  let fk=null,ss=null,se=null;
  if(ae&&M.contains(ae)&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)){
    fk=ae.id?("#"+ae.id):(idx>=0?("#ix:"+idx):null);
    try{ss=ae.selectionStart;se=ae.selectionEnd;}catch(e){}
  }
  /* 关键：记录横向滚动容器的 scrollLeft，重渲染后还原，避免手动调座时点击后画面"乱跳转" */
  const _scSel=".seat-scroll,.rd-seat-scroll,.tt-wrap,.tbl-wrap,.hs-wrap,.hs-chips,.subj-chips,#examBar,#subnav";
  const _scBefore=[...M.querySelectorAll(_scSel)].map(el=>el.scrollLeft);
  if(ANIM_TIMER){clearTimeout(ANIM_TIMER);ANIM_TIMER=null;}
  M.classList.remove("anim");                                /* 关键：禁止重绘重播动画 */
  /* 桌面端防跳根因：innerHTML 清空重建的同步瞬间文档高度塌陷到视口高，浏览器把 scrollY 钳制到 0。
     重建前用 min-height 撑住原高度，杜绝塌陷，让同步 scrollTo 立即生效、无闪烁。 */
  const _lockH=M.offsetHeight; if(_lockH>0) M.style.minHeight=_lockH+"px";
  M.innerHTML=VIEWS[CUR]();
  if(CUR==="tt")setTimeout(ttDrawNow,60);
  if(CUR==="roll")setTimeout(function(){SYNC_refreshStatus();SYNC_renderLive();},0);
  flushCharts(false); setTimeout(()=>flushCharts(true),18);
  /* 按 id 优先还原：同 id 的输入框重建后草稿归位；无 id 的按索引兜底（仅当数量未变，避免错位串值）。
     日期/select 也一并还原，避免『切部分同学』后日期跳回今天、科目重置。 */
  const after=[...M.querySelectorAll("input,textarea,select")];
  const byId={}; after.forEach(el=>{ if(el.id) byId[el.id]=el; });
  all.forEach((el,i)=>{
    const snap=_valSnap[i]; if(!snap) return;
    const tgt=el.id?byId[el.id]:(after.length===all.length?after[i]:null);
    if(!tgt) return;
    try{
      if(snap.si!==undefined && tgt.tagName==="SELECT" && snap.si>=0 && snap.si<tgt.options.length) tgt.selectedIndex=snap.si;
      else if(snap.c!==undefined && tgt.tagName==="INPUT" && tgt.type==="checkbox") tgt.checked=snap.c;
      /* 看板留言框 syncT 不走快照还原：手动值已由 SYNC_onTA 实时落盘、自动值由模板按当前时间生成，
         还原会把切模式/点名前的旧文案写回，导致显示与推送不一致。跳过它，值始终以模板渲染为准。 */
      else if(snap.v!==undefined && tgt.value!==snap.v && tgt.id!=="syncT") tgt.value=snap.v;
    }catch(e){}
  });
  if(fk){
    let el=null;
    if(fk.indexOf("#ix:")===0){el=after[Number(fk.slice(4))]||null;}
    else el=byId[fk.slice(1)]||null;
    if(el){try{el.focus({preventScroll:true});if(ss!=null&&el.setSelectionRange)el.setSelectionRange(ss,se);}catch(e){}}
  }
  /* 桌面端防跳：innerHTML 重建瞬间文档高度会塌陷到视口高，此时 scrollTo 被浏览器钳制到 0，
     点座位「手动调整」/课表「对调·调课」按钮就会跳回顶部。同步还原一次，再双 rAF 等布局恢复后兜底还原。 */
  window.scrollTo(0,y);
  if(y>0) requestAnimationFrame(()=>requestAnimationFrame(()=>{
    M.style.minHeight="";                             /* 布局已稳定，释放锁高 */
    if(Math.abs(window.scrollY-y)>1){ try{window.scrollTo(0,y);}catch(e){} }
  }));
  else M.style.minHeight="";
  renderTabBadges();                                  /* 待办/待回访变动后实时刷新标签角标 */
  bindAllDragScroll();
  decoH3();
  /* 还原横向滚动位置（手动调座：点击交换后座位表不再跳回最左） */
  const _scAfter=[...M.querySelectorAll(_scSel)];
  _scAfter.forEach((el,i)=>{ if(_scBefore[i]!=null) try{el.scrollLeft=_scBefore[i];}catch(e){} });
}
const jumpStu=n=>{CUR_STU=n;go("pf");};
const badge=e=>`<span class="badge" style="background:${eC(e)}">${EDGE[e]}</span>`;
/* 实心=成绩差(班内后1/4)，空心描边=偏科(名次落后本人其他科)；wx 省略时只显示成绩差，向后兼容 */
const weakIco=(w,wx)=>(w||[]).map(s=>`<span class="wb" style="background:${SCOL[s]}" title="${s}：成绩差（班内后1/4）">${s[0]}</span>`).join("")
  + (wx||[]).map(s=>`<span class="wb wb-skew" style="border-color:${SCOL[s]};color:${SCOL[s]}" title="${s}：偏科（班内名次明显落后本人其他科）">${s[0]}</span>`).join("");
const SRC={praise:"表扬",critic:"批评",hw:"作业未交",py:"辅导",manual:"手动",chat:"谈心"};
const srcTag=s=>s?` <span class="srctag src-${s}">${SRC[s]||s}</span>`:"";
/* 积分流水时间：新写入带 t；旧流水从 id(Date.now()+随机) 反推，保证周/月报表与单人明细可用 */
function ptTime(e){
  if(!e)return 0;
  if(typeof e.t==="number"&&e.t>0)return e.t;
  const n=Number(e.id);
  return (Number.isFinite(n)&&n>1e11)?Math.floor(n/1e6)*1e6:0;
}
function ptDateStr(ms){if(!ms)return "";const d=new Date(ms),p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;}
const progTag=p=>p==null?"":(p>0?`<span class="tag-up">▲${p}</span>`:(p<0?`<span class="tag-down">▼${-p}</span>`:"<span style='color:#94a3b8'>–</span>"));

/* ---------- 周末课表（DATA.meta.weekendTt：构建时从年级周末课表 xlsx 提取本班列） ----------
   与平时课表完全独立：节次/时间不同（周六 6:40 早读；周日 15:05 起含晚自习），
   不写进 TT_PERIODS，避免污染周一~周日网格。周末当天首页「此刻」自动优先取本表。 */
let WE_DAY=null;                       /* 用户手动选中的日期；null=自动（当天 / 最近一天） */
function weData(){const w=DATA.meta&&DATA.meta.weekendTt;return (w&&w.days&&w.days.length)?w:null;}
function weToday(){const w=weData();if(!w)return null;const t=todayStr();return w.days.find(d=>d.date===t)||null;}
function weNowInfo(day,nm){
  let cur=-1,nxt=-1;
  for(let i=0;i<day.rows.length;i++){if(nm>=day.rows[i].s&&nm<day.rows[i].e){cur=i;break;}}
  for(let i=Math.max(cur+1,0);i<day.rows.length;i++){if(day.rows[i].s>nm){nxt=i;break;}}
  return {cur:cur,nxt:nxt};
}
function weCurDay(){
  const w=weData();if(!w)return null;
  const t=todayStr();
  if(WE_DAY){const p=w.days.find(d=>d.date===WE_DAY);if(p)return p;}
  return w.days.find(d=>d.date===t)||(t<w.days[0].date?w.days[0]:w.days[w.days.length-1]);
}
function weSetDay(dt){WE_DAY=dt;WE_LIVE_SIG="";refresh();}
/* 周末课表：仅当「当前/下一节」真的变化时才重绘，避免每分钟无谓整页重建 */
let WE_LIVE_SIG="";
function weLiveTick(){
  if(CUR!=="we")return;
  const d=weCurDay();if(!d)return;
  const n=new Date(),i=weNowInfo(d,n.getHours()*60+n.getMinutes());
  const sig=d.date+"|"+i.cur+"|"+i.nxt;
  if(sig===WE_LIVE_SIG)return;
  WE_LIVE_SIG=sig;refresh();
}
function weState(d){
  const t=todayStr(), a=s=>{const x=s.split("-").map(Number);return new Date(x[0],x[1]-1,x[2]);};
  if(t<d.date)return {k:"soon",txt:"距 "+d.label+" 还有 "+Math.round((a(d.date)-a(t))/86400000)+" 天"};
  if(t>d.date)return {k:"past",txt:d.label+"课程已结束"};
  return {k:"live",txt:"今天 · 周末课表进行中"};
}
const weLab=r=>(r.p===r.subj?r.p:r.p+" "+r.subj);   /* 避免「午休 午休」这类重复 */
/* 真正「再下一节」：从给定节次之后找下一个有课且非午休的行（跳过 rest 空档） */
const weNxt2=(day,i)=>{for(let j=i+1;j<day.rows.length;j++){const r=day.rows[j];if(r.kind!=="rest"&&r.s!=null)return j;}return -1;};
/* 周末课表的「下次上课」：今天已无课时，找日期在今天的下一日首节，避免跳过次日课程 */
function weNextDayStart(){
  const w=weData();if(!w)return null;
  const t=todayStr();
  for(const d of w.days){
    if(d.date>t){const r=d.rows.find(x=>x.kind!=="rest"&&x.s!=null);if(r)return d.label+" "+r.time+" 上课";}
  }
  return null;
}
/* 通用一键复制（发家长群通报等）：成功给可见反馈，失败弹可手动选中的文本，避免静默无反应 */
function copyToClipboard(txt,okMsg){
  const done=()=>pubToast(okMsg||"✅ 已复制，可直接粘贴",true);
  const fb=()=>{const ta=document.createElement("textarea");ta.value=txt;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){cfmNotice("自动复制失败，请手动复制：\n"+txt);}document.body.removeChild(ta);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done).catch(fb);else fb();
}
function weCopy(){
  const w=weData(),d=weCurDay();if(!w||!d)return;
  const lines=[DATA.meta.cls+" "+(w.title||"周末课表")+" "+d.label+"（"+d.date+"）"];
  if(d.note)lines.push(d.note);
  d.rows.forEach(r=>lines.push(`${r.time}  ${r.p}  ${r.subj}${r.teacher?"  "+r.teacher:""}${r.tag?"  ["+r.tag+"]":""}${r.note?"  ["+r.note+"]":""}`));
  const txt=lines.join("\n");
  const done=()=>toast("✅ 已复制，可粘贴到家长群");
  const fb=()=>{const ta=document.createElement("textarea");ta.value=txt;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done();}catch(e){toast("复制失败，请长按选择文字");}document.body.removeChild(ta);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done).catch(fb);else fb();
}
function vWeekend(){
  const w=weData();
  if(!w)return `<div class="card"><h3>📅 周末课表</h3><div class="note">暂无周末课表数据</div></div>`;
  const d=weCurDay(),n=new Date(),nm=n.getHours()*60+n.getMinutes(),t=todayStr();
  const st=weState(d),isToday=d.date===t,ni=weNowInfo(d,nm);
  const es=s=>String(s==null?"":s).replace(/</g,"&lt;").replace(/>/g,"&gt;");
  let h=`<div class="card"><h3>📅 ${es(w.title||"周末课表")} <span class="we-range">${es(w.days[0].short)} – ${es(w.days[w.days.length-1].short)}</span></h3>`;
  h+=`<div class="we-state"><b>${es(st.txt)}</b>`;
  if(isToday){
    const rc=ni.cur>=0?d.rows[ni.cur]:null,rn=ni.nxt>=0?d.rows[ni.nxt]:null;
    const n2=ni.nxt>=0?weNxt2(d,ni.nxt):-1, r2=n2>=0?d.rows[n2]:null;
    h+=`<span>${rc?`正在上 <b>${es(weLab(rc))}${rc.teacher?" · "+es(rc.teacher):""}</b>`:(rn?`下一节 ${es(rn.time)} ${es(weLab(rn))}`:"今日课程已结束")}</span>`;
    if(r2)h+=`<span style="color:var(--mut)">再下一节 ${es(r2.time)} ${es(weLab(r2))}</span>`;
  }else h+=`<span style="color:var(--mut)">点下方日期可查看另一天</span>`;
  h+=`</div>`;
  h+=`<div class="we-days">${w.days.map(x=>`<button class="we-day${x.date===d.date?" on":""}" onclick="weSetDay('${x.date}')">${x.label} ${x.short}${x.date===t?'<i class="today">今天</i>':""}</button>`).join("")}</div>`;
  if(d.note)h+=`<div class="we-note">🕑 ${es(d.note)}</div>`;
  h+=`<div class="we-rows"><div class="we-row we-head"><span class="we-t">时间</span><span class="we-p">节次</span><div style="font-size:11px">课程 · 任课教师</div></div>`;
  d.rows.forEach((r,i)=>{
    const col=SCOL[r.subj]||(r.kind==="rest"?"#94a3b8":"#64748b");
    const now=isToday&&ni.cur===i,past=(d.date<t)||(isToday&&r.e<=nm);
    const body=`<span class="we-cell" style="background:${col}">${es(r.subj)}${r.teacher?`<small>${es(r.teacher)}</small>`:""}</span>`;
    h+=`<div class="we-row${now?" now":""}${past?" past":""}${r.kind==="rest"?" rest":""}"><span class="we-t">${es(r.time)}</span><span class="we-p">${es(r.p)}</span><div class="we-cellwrap">${body}${now?'<i class="we-live">正在上</i>':""}${r.tag?`<i class="we-tag">${es(r.tag)}</i>`:""}${r.note?`<i class="we-tag">${es(r.note)}</i>`:""}</div></div>`;
  });
  h+=`</div><div class="we-foot">📌 来源：${es(w.source)}（按本班列提取）｜早读科目按任课教师反查，当前节次随设备时间自动高亮。</div></div>`;
  h+=`<div class="we-toolbar"><button onclick="weCopy()">📋 复制文字</button><button onclick="go('tt')">🗓 平时课表</button></div>`;
  return h;
}

/* ---------- 首页「此刻」：联动作息 / 课表 / 待办 / 作业（每分钟局部刷新，不整页重绘） ---------- */
function schedNow(){
  const sc=(DATA.meta&&DATA.meta.sched)||null;
  if(!sc)return {cur:null,nxt:null};
  const items=[];sc.groups.forEach(g=>g.items.forEach(it=>items.push(it)));
  const n=new Date(),nm=n.getHours()*60+n.getMinutes();
  let idx=-1;
  for(let i=0;i<items.length;i++){
    const s=items[i].s;if(s==null)continue;
    let e=items[i].e;
    if(e==null){e=1440;for(let j=i+1;j<items.length;j++){if(items[j].s!=null){e=items[j].s;break;}}}
    if(nm>=s&&nm<e){idx=i;break;}
  }
  const nxt=idx>=0?(items.slice(idx+1).find(x=>x.s!=null)||null):null;
  return {cur:idx>=0?items[idx]:null,nxt:nxt};
}
/* 下次上课提示：取作息表里最早一段的开始时间，周末→「周一 HH:MM」，工作日空闲→「明日 HH:MM」 */
function nextSchoolStart(){
  const sc=(DATA.meta&&DATA.meta.sched)||null; if(!sc)return "明日见";
  let mn=1441; sc.groups.forEach(g=>g.items.forEach(it=>{if(it.s!=null&&it.s<mn)mn=it.s;}));
  if(mn>1440)return "明日见";
  const hh=String(Math.floor(mn/60)).padStart(2,"0"), mm=String(mn%60).padStart(2,"0");
  const wd=new Date().getDay();            /* 0=周日 … 6=周六 */
  const day=(wd===0||wd===6)?"周一":"明日";
  return `📅 ${day} ${hh}:${mm} 上课`;
}
function ovNowHTML(){
  const n=new Date(),wk=["日","一","二","三","四","五","六"][n.getDay()];
  const d=Math.max(0,Math.ceil((getNextGK()-n)/86400000));
  const sp=schedNow(), ni=ttNowInfo(), tt=getTT(), grid=tt.grid[ni.today]||{};
  let pi=ni.cur>=0?ni.cur:TT_PERIODS.findIndex(p=>TT_TIMES[p]&&TT_TIMES[p][0]>ni.nowMin);
  const per=pi>=0?TT_PERIODS[pi]:null, cell=per?grid[per]:null;
  /* 空闲时段（无当前/下一节课）不再重复"已结束"，改为提示下次上课时间，避免两格都写"已结束"显得像 bug */
  const nextHint=nextSchoolStart();
  let curCls=cell?`${cell.subj}${cell.teacher?" · "+cell.teacher:""}`:(per?per+" · 无课":"今日已放学");
  let clab=ni.cur>=0?"正在上":(per?"下一节":"课程状态");
  const np=pi>=0?TT_PERIODS[pi+1]:null, nc=np?grid[np]:null;
  let nxtCls=np?`再下一节 ${np} ${nc?nc.subj+(nc.teacher?" · "+nc.teacher:""):"无课"}`:nextHint;
  /* 周末课表日期内优先按周末课表显示：平时作息/平时课表在周末都不适用，两格一起接管 */
  let scLab="当前作息",scMain=sp.cur?sp.cur.name:"非作息时段",scSub=sp.nxt?"下一项 "+sp.nxt.name:nextHint;
  const wt=weToday();
  let rc=null,rn=null;
  if(wt){
    const wi=weNowInfo(wt,ni.nowMin); rc=wi.cur>=0?wt.rows[wi.cur]:null; rn=wi.nxt>=0?wt.rows[wi.nxt]:null;
    scLab="周末作息";
    scMain=rc?`${rc.p} ${rc.time}`:(rn?"课间 · 下节 "+rn.time:"今日课程已结束");
    const nx=rn?null:weNextDayStart(), nextHintWe=nx?("📅 "+nx):nextHint;   /* 今日课毕：提示次日首节，而非跳到周一 */
    scSub=rn?"下一项 "+weLab(rn):nextHintWe;
    clab=wt.label+" · "+(rc?"正在上":"课程状态");
    curCls=rc?`${rc.subj}${rc.teacher?" · "+rc.teacher:""}`:(rn?`下一节 ${weLab(rn)}`:"周末课程已结束");
    nxtCls=rn?`接下来 ${rn.time} ${weLab(rn)}${rn.teacher?" · "+rn.teacher:""}`:nextHintWe;
  }
  const links=wt?`<a onclick="go('we')">📅 ${(DATA.meta&&DATA.meta.weekendTt&&DATA.meta.weekendTt.title)||"周末课表"}</a><a onclick="go('tt')">🗓 平时课表</a>`
                :`<a onclick="go('zx')">⏰ 作息</a><a onclick="go('tt')">🗓 课表</a>`;
  const todoList=LS("g16_todo",[]).filter(t=>!t.done),todos=todoList.length;
  const todoDue=todoList.filter(t=>t.due&&t.due<=todayStr()).length;
  const hw=LS("g16_hw",[]).filter(x=>x.date===todayStr()).length;
  const es=s=>String(s==null?"":s).replace(/</g,"&lt;").replace(/>/g,"&gt;");
  /* 实时状态点：进行中(绿)/待开始(橙)/已放学(灰)，替代原先与头部重复的「11月8日 周日 · 高考 N 天」行 */
  const inSession=(wt&&rc)||(sp.cur);
  const hasNext=rn||per||sp.nxt;
  const liveCls=inSession?"live":(hasNext?"soon":"off");
  const liveTxt=inSession?"进行中":(hasNext?"待开始":"已放学");
  return `<div class="card now-card" id="nowCard">
    <div class="now-hd"><span>🕐 此刻</span><span class="now-pill ${liveCls}">${liveTxt}</span></div>
    <div class="now-grid">
      <div class="now-box"><small>${es(scLab)}</small><b>${es(scMain)}</b><span>${es(scSub)}</span></div>
      <div class="now-box"><small>${clab}</small><b>${es(curCls)}</b><span>${es(nxtCls)}</span></div>
    </div>
    <div class="now-links">${links}<a onclick="go('todo')">✅ 待办 ${todos}${todoDue?' · ⚠'+todoDue+'到期':''}</a><a onclick="go('hw')">📝 作业 ${hw}</a></div>
  </div>`;
}
function ovTick(){if(CUR!=="ov")return;const el=document.getElementById("nowCard");if(el)el.outerHTML=ovNowHTML();}
/* 泗洪天气（Open-Meteo，免费无需 key，支持 CORS，纯前端直连；缓存 30 分钟，离线也能显示上次结果） */
const WX_CODE={0:["☀️","晴"],1:["🌤","晴间多云"],2:["⛅","多云"],3:["☁️","阴"],45:["🌫","雾"],48:["🌫","雾凇"],51:["🌦","毛毛雨"],53:["🌦","毛毛雨"],55:["🌦","毛毛雨"],56:["🌧","冻毛毛雨"],57:["🌧","冻毛毛雨"],61:["🌧","小雨"],63:["🌧","中雨"],65:["🌧","大雨"],66:["🌧","冻雨"],67:["🌧","冻雨"],71:["🌨","小雪"],73:["🌨","中雪"],75:["🌨","大雪"],77:["🌨","雪粒"],80:["🌦","阵雨"],81:["🌦","阵雨"],82:["🌦","强阵雨"],85:["🌨","阵雪"],86:["🌨","阵雪"],95:["⛈","雷阵雨"],96:["⛈","雷阵雨伴冰雹"],99:["⛈","雷阵雨伴冰雹"]};
function WX_INFO(c){const x=WX_CODE[c]||["🌡","—"];return{emoji:x[0],txt:x[1]};}
function wxHTML(){
  const c=LS("wb_weather",null);
  const body=c&&c.data?wxInner(c.data,c.t):'<div class="wx-loading">🛰 正在获取泗洪天气…</div>';
  return `<div class="card wx-card" id="wxCard">
    <div class="wx-hd"><span class="wx-loc">📍 泗洪</span><span class="wx-up" id="wxUp">${c&&c.t?("更新于 "+c.t):""}</span></div>
    <div id="wxBody">${body}</div>
  </div>`;
}
function wxInner(d,t){
  const ci=WX_INFO(d.current.weather_code);
  const hi=d.daily.temperature_2m_max, lo=d.daily.temperature_2m_min, dc=d.daily.weather_code, dd=d.daily.time;
  const wk=["日","一","二","三","四","五","六"];const _td=new Date().getDay();
  const lab=i=>i===0?"今天":i===1?"明天":"周"+wk[(_td+i)%7];
  let fore="";
  for(let i=0;i<Math.min(3,dd.length);i++){const x=WX_INFO(dc[i]);fore+=`<div class="wf"><div class="wf-d">${lab(i)}</div><div class="wf-e">${x.emoji}</div><div class="wf-d">${x.txt}</div><div class="wf-t">${Math.round(hi[i])}°/${Math.round(lo[i])}°</div></div>`;}
  return `<div class="wx-row"><div class="wx-main"><div class="wx-emoji">${ci.emoji}</div><div class="wx-temp">${Math.round(d.current.temperature_2m)}°</div><div class="wx-rt"><div class="wx-txt">${ci.txt}</div><div class="wx-feel">体感 ${Math.round(d.current.apparent_temperature)}°</div></div></div>
  <div class="wx-meta"><span>💧 湿度 <b>${d.current.relative_humidity_2m}%</b></span><span>💨 风 <b>${Math.round(d.current.wind_speed_10m)} km/h</b></span></div>
  <div class="wx-fore">${fore}</div></div>`;
}
function loadWeather(){
  const el=document.getElementById("wxBody");if(!el)return;
  const c=LS("wb_weather",null);
  if(c&&c.ts&&(Date.now()-c.ts<30*60*1000))return; /* 30 分钟内用缓存，避免频繁请求 */
  const url="https://api.open-meteo.com/v1/forecast?latitude=33.4475&longitude=118.2057&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=3&timezone=Asia/Shanghai";
  const ctl=(typeof AbortController!=="undefined")?new AbortController():null;
  const timer=setTimeout(()=>{if(ctl)ctl.abort();},8000); /* 网络挂起时兜底，避免永远停在「正在获取」 */
  fetch(url,ctl?{signal:ctl.signal}:undefined).then(r=>r.json()).then(d=>{
    clearTimeout(timer);
    if(!d||!d.current)throw 0;
    const n=new Date();const t=String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0");
    try{LSset("wb_weather",{data:d,ts:Date.now(),t:t});}catch(e){}
    const up=document.getElementById("wxUp");if(up)up.textContent="更新于 "+t;
    const b=document.getElementById("wxBody");if(b)b.innerHTML=wxInner(d,t);
  }).catch(()=>{
    clearTimeout(timer);
    const b=document.getElementById("wxBody");
    if(b&&!LS("wb_weather",null))b.innerHTML='<div class="wx-err">😕 天气暂不可用 · <a onclick="loadWeather()">重试</a></div>';
  });
}

/* 新闻日报：外部分享页（WorkBuddy 自动出片，地址固定、每日更新）。实质是一段每日生成的新闻视频，在工作台内用弹层 iframe 播放，不跳出新页面。
   弹层含：加载态（spinner，覆盖视频出片前的黑屏空窗）、失败兜底（加载超时给出「新窗口打开」）、刷新（重新拉取最新一期）。 */
const NEWS_URL="https://a1e76c30d65d3efc5.app.workbuddy.host/?sharecode=X6FFEAKJWC";
let NEWS_CAP_T=null, NEWS_FAIL_T=null, NEWS_LOADED=false;
function newsTodayLabel(){ const d=new Date(); return (d.getMonth()+1)+"月"+d.getDate()+"日"; }
function newsShowLoading(){ const ld=document.getElementById("newsLoading"),er=document.getElementById("newsErr"); if(ld)ld.classList.remove("hide"); if(er)er.classList.remove("show"); }
function newsArmTimers(){
  clearTimeout(NEWS_CAP_T); clearTimeout(NEWS_FAIL_T);
  NEWS_CAP_T=setTimeout(()=>{const ld=document.getElementById("newsLoading"); if(ld&&!NEWS_LOADED)ld.classList.add("hide");},7000);                       // 硬上限：7s 后无论是否加载都揭示
  NEWS_FAIL_T=setTimeout(()=>{ if(!NEWS_LOADED){const er=document.getElementById("newsErr");if(er)er.classList.add("show");const ld=document.getElementById("newsLoading");if(ld)ld.classList.add("hide");} },5000); // 5s 仍无加载事件 → 判失败（真机 iframe 跨域常被拦，快速兜底到新窗口）
}
function isMobile(){
  const ua=navigator.userAgent||"";
  const touch=('ontouchstart' in window)||navigator.maxTouchPoints>0;
  const small=window.innerWidth<=820;
  const uaMobile=/iPhone|iPad|iPod|Android|Mobile|Windows Phone|webOS|BlackBerry/i.test(ua);
  return uaMobile || (touch&&small);
}
function openNewsModal(){
  if(!NEWS_URL){ if(typeof toast==="function")toast("暂无可播放的新闻链接"); return; }
  const m=document.getElementById("newsModal"),f=document.getElementById("newsFrame"),e=document.getElementById("newsExt"),dt=document.getElementById("newsDate"),eb=document.getElementById("newsErrBtn");
  if(dt)dt.textContent=newsTodayLabel()+" · 最新一期";
  if(e)e.href=NEWS_URL;
  if(eb)eb.href=NEWS_URL;
  const e2=document.getElementById("newsExt2"); if(e2)e2.href=NEWS_URL;
  // 移动端：iOS/安卓浏览器会拦截工作台内嵌视频页面的登录态 cookie（第三方 cookie/ITP），
  // 导致 latest.mp4 返回 403 黑屏。因此不在工作台内嵌播放，而是用「用户手势触发的原生 <a target=_blank>」
  // 直接打开独立窗口（一方站点，cookie 可用、可正常播放）。
  // 关键：移动端【绝不显示任何提示卡/模态】，只开新窗口这一层——关掉视频窗口即完成，不存在第二次关闭。
  // 此前 §25/§27 用 window.open 返回值判断 + 提示卡兜底，移动端 onclick 关闭不可靠，导致「关新窗口 + 关提示卡」两次关闭。
  if(isMobile()){
    if(f){f.removeAttribute("src"); f.style.display="none";}
    const a=document.createElement("a");
    a.href=NEWS_URL; a.target="_blank"; a.rel="noopener";
    document.body.appendChild(a); a.click(); a.remove();
    if(typeof toast==="function")toast("已在新窗口打开新闻日报 ▶");
    m.classList.remove("show");
    return;
  }
  if(f){f.style.display="";}
  newsShowLoading(); NEWS_LOADED=false;
  if(f){f.onload=newsOnLoad; f.src=NEWS_URL;}   // 设置 src 即触发加载（含视频出片前的空窗）；onload 用 JS 绑定，避开空 src 初始解析时的未定义报错
  m.classList.add("show");
  newsArmTimers();
}
function newsOnLoad(){ NEWS_LOADED=true; clearTimeout(NEWS_CAP_T); clearTimeout(NEWS_FAIL_T); NEWS_CAP_T=setTimeout(()=>{const ld=document.getElementById("newsLoading");if(ld)ld.classList.add("hide");},2600); } // shell 加载后留 2.6s 覆盖视频启动空窗
function newsReload(){ const f=document.getElementById("newsFrame"); newsShowLoading(); NEWS_LOADED=false; if(f){f.onload=newsOnLoad; f.src=NEWS_URL;} newsArmTimers(); }
function closeNewsModal(){ const m=document.getElementById("newsModal"); if(m)m.classList.remove("show"); const f=document.getElementById("newsFrame"); if(f){f.onload=null; f.src=""; f.style.display="";} clearTimeout(NEWS_CAP_T); clearTimeout(NEWS_FAIL_T); }

/* ---------- 概览 ---------- */
function vOverview(){
  const s=EX().stats;
  let h=ovNowHTML();
  h+=wxHTML();
  const NW_TODAY=newsTodayLabel();
  h+=`<div class="card nw-card" onclick="openNewsModal()"><div class="nw-vid"><span class="nw-play">▶</span></div><div class="nw-tx"><div class="nw-t">新闻日报 <span class="nw-tag">视频</span></div><div class="nw-s">▶ 点此播放 · 每日自动更新</div></div><div class="nw-meta"><span class="nw-date">${NW_TODAY}</span><span class="nw-go">›</span></div></div>`;
  h+=`<div class="ov-sec">快捷工具</div>`;
  h+=`<div class="quick">
    <a style="--qc:#3b82f6" onclick="switchTab('cl');setTimeout(()=>go('roll'),60)"><span class="qi">✋</span>点名</a>
    <a style="--qc:#22c55e" onclick="switchTab('rc');setTimeout(()=>go('hw'),60)"><span class="qi">📝</span>作业</a>
    <a style="--qc:#f59e0b" onclick="switchTab('cl');setTimeout(()=>go('py'),60)"><span class="qi">🌟</span>培优补差</a>
    <a style="--qc:#a855f7" onclick="switchTab('rc');setTimeout(()=>go('chat'),60)"><span class="qi">💬</span>谈心</a>
    <a style="--qc:#ef4444" onclick="switchTab('rc');setTimeout(()=>go('memo'),60)"><span class="qi">📌</span>备忘录</a>
    <a style="--qc:#06b6d4" onclick="switchTab('rc');setTimeout(()=>go('todo'),60)"><span class="qi">✅</span>待办</a>
  </div>`;
  h+=`<div class="ov-sec">数据看板 <span class="ov-sec-s">${CUR_EXAM}</span></div>`;
  h+=`<div class="grid3">
    ${kpi(s.n,"参考人数")}
    ${kpi(s.avg,"班级均分",`<div class="d">较上场 ${s.avg>=s.avgQ?"+":""}${(s.avg-s.avgQ).toFixed(1)}</div>`)}
    ${kpi(s.benyi,"达本一")}
    ${kpi(s.benke,"达本科")}
    ${kpi(s.critUp.length+s.critDown.length,"本一临界生")}
    ${kpi(s.focus.length,"重点关注(≥2弱)")}
  </div>`;
  h+=`<div class="card spark-card"><div class="spark-top"><span>班均分走势</span><b>${s.avg}</b></div>
    <canvas id="cvSpark" class="chart" height="92" style="width:100%;height:92px"></canvas>
    <div class="spark-foot"><span>上场 ${s.avgQ}</span><span class="spark-chg ${s.avg>=s.avgQ?'up':'down'}">${s.avg>=s.avgQ?'▲':'▼'} ${(s.avg-s.avgQ).toFixed(1)} 分</span></div></div>`;
  chartDraw("cvSpark",{data:DATA.meta.examOrder.map(e=>DATA.exams[e].stats.avg),color:"#1e3a8a"},drawSpark);
  h+=`<div class="card"><h3>达线率</h3>${rate((s.benyi/s.n*100).toFixed(1),"一本率 %","var(--yi)")}${rate((s.benke/s.n*100).toFixed(1),"本科率 %","var(--ben)")}</div>`;
  h+=`<div class="card"><h3>班均分：上场 → ${CUR_EXAM}</h3>
    <div style="display:flex;align-items:center;gap:10px;margin:6px 0"><span style="width:74px;font-size:12px;color:var(--mut)">${prevExam()||CUR_EXAM}</span><div class="bar" style="flex:1"><i style="width:${s.avgQ/s.maxAvg*100}%;background:#b0bec5"></i></div><b>${s.avgQ}</b></div>
    <div style="display:flex;align-items:center;gap:10px;margin:6px 0"><span style="width:74px;font-size:12px;color:var(--mut)">${CUR_EXAM}</span><div class="bar" style="flex:1"><i style="width:${s.avg/s.maxAvg*100}%"></i></div><b>${s.avg}</b></div></div>`;
  /* 线上10分(u)分数已≥本一线，本身即达本一；线下10分(d)才是未达线的真临界。
     分两组列示并标注，避免"已达本一却叫临界生"的语义矛盾。 */
  const _cu=s.critUp||[],_cd=s.critDown||[];
  h+=`<div class="card"><h3>本一临界生（重点帮扶）</h3>`
    +(_cu.length?`<div style="font-size:11px;color:var(--mut);margin:2px 0 4px">已达本一·踩线10分内（稳住）</div><div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px">${_cu.map(n=>`<span class="chip" style="background:${eC(byN(n).e)}" onclick="jumpStu('${n}')">${n}</span>`).join("")}</div>`:'')
    +(_cd.length?`<div style="font-size:11px;color:var(--mut);margin:2px 0 4px">未达本一·线下10分内（冲刺）</div><div style="display:flex;flex-wrap:wrap;gap:5px">${_cd.map(n=>`<span class="chip" style="background:${eC(byN(n).e)}" onclick="jumpStu('${n}')">${n}</span>`).join("")}</div>`:'')
    +((!_cu.length&&!_cd.length)?'<div class="empty">无</div>':'')
    +`</div>`;
  h+=`<div class="card"><h3>重点关注名单（≥2科成绩差）</h3>${s.focus.map(n=>`<span class="chip" style="background:#fff;border-color:var(--red);color:var(--red)" onclick="jumpStu('${n}')">${n} ${weakIco(byN(n).w,byN(n).wx)}</span>`).join("")||'<div class="empty">无</div>'}</div>`;
  /* 分布一览：两级包含——达本科({bk}=y+u+d+b) ⊃ 达本一(y+u) ⊃ 线上10分(u)，
     本一线下10分(d)与「仅达本科」(b)也都在本科线之上。各栏显示真实累计人数，用缩进树体现包含，
     不把已过线者漏在总数外（达本科=b+y+u+d，未达本科=n，二者互斥且合计=n全班）。 */
  const _bY=s.byEdge.y||0,_bU=s.byEdge.u||0,_bD=s.byEdge.d||0,_bB=s.byEdge.b||0;
  const _yTotal=_bY+_bU;                 // 真实达本一 = 达本一 + 线上10分
  const _bkTotal=_yTotal+_bD+_bB;        // 真实达本科 = 达本一 + 线上10分 + 本一线下10分 + 仅达本科
  const _dot=c=>`<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${c};margin-right:7px;vertical-align:middle;flex:none"></i>`;
  const _distRow=(lab,cnt,col,lv=0)=>`<div style="display:flex;align-items:center;gap:6px;margin:6px 0"><span style="flex:none;width:126px;font-size:12px;white-space:nowrap;color:${lv?'var(--mut)':'inherit'};padding-left:${lv*18}px;box-sizing:border-box">${lab}</span><div class="bar" style="flex:1;min-width:0"><i style="width:${cnt/s.n*100}%;background:${col}"></i></div><b style="flex:none;width:24px;text-align:right">${cnt}</b></div>`;
  h+=`<div class="card"><h3>分布一览</h3>`
    +_distRow(badge('b'),_bkTotal,'#90caf9',0)
    +_distRow(_dot('#a5d6a7')+'达本一',_yTotal,'#a5d6a7',1)
    +_distRow(_dot('#ffd54f')+'其中线上10分',_bU,'#ffd54f',2)
    +_distRow(_dot('#ff8a65')+'本一线下10分',_bD,'#ff8a65',1)
    +_distRow(_dot('#90caf9')+'仅达本科',_bB,'#90caf9',1)
    +_distRow(badge('n'),s.byEdge.n||0,'#cfd8dc',0)
    +((s.byEdge.x||0)?_distRow(badge('x'),s.byEdge.x,'#e2e8f0',0):'')
    +`</div>`;
  h+=`<div class="ov-end">下滑查看完整学情 · 长按 ⌘K 唤出命令面板</div>`;
  return h;
  function rate(v,t,col){return `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mut);margin-bottom:4px"><span>${t}</span><b>${v}</b></div><div class="bar"><i style="width:${v}%;${col?`background:${col}`:""}"></i></div></div>`;}
}

/* ---------- 成绩 ---------- */
let SC={q:"",f:"all",sort:"r"};
/* 全局 IME(中文输入法)守卫：任何输入框在拼音组合期间，都不触发整页重建 / 实时筛选，
   否则输入框被 innerHTML 替换 → 组词被打断、光标丢失、页面乱跳。 */
let _COMPOSING=false;
document.addEventListener('compositionstart',e=>{const t=e.target;if(t&&/^(INPUT|TEXTAREA)$/.test(t.tagName)){_COMPOSING=true;if(t.id==='scq'){SC._ime=1;SC.q=t.value;}}});
document.addEventListener('compositionend',e=>{const t=e.target;if(t&&/^(INPUT|TEXTAREA)$/.test(t.tagName)){_COMPOSING=false;if(t.id==='scq'){SC._ime=0;SC.q=t.value;scApply();}}});
/* 成绩页筛选：只替换 <tbody>，绝不重建 input / 不回顶 / 不重放动画。
   旧实现每输入一字就 go('sc')，会触发 window.scrollTo(0,0) + focus 自动滚动 + 卡片入场动画，
   表现为"填写时页面晃动、有时跳回顶部、中文组词被打断、光标丢"。 */
/* 单科单元格：分数(主) + 班内名次(角标)，底色按科目色淡染；点击整行照常进详情，不拦截 */
/* 弱科标记（全站统一）：rel=成绩差(班内后1/4)、skew=偏科(名次落后本人其他科)，两者可并存 */
function weakMark(s,sub){
  const rel=(s.w||[]).includes(sub), skew=(s.wx||[]).includes(sub);
  if(rel&&skew)return '<span class="sc-sub-w" style="background:#7c3aed" title="成绩差+偏科">弱偏</span>';
  if(rel)return '<span class="sc-sub-w" title="成绩差：班内后1/4">弱</span>';
  if(skew)return '<span class="sc-sub-w sc-sub-skew" title="偏科：班内名次明显落后本人其他科">偏</span>';
  return '';
}
function scSubCell(s,sub){
  const sc=s.s?.[sub], rk=rankMap(CUR_EXAM,sub)[s.n];
  if(sc==null||isNaN(sc))return `<td class="num sc-sub" style="--sc:#cbd5e1">—</td>`;
  const rate=+(sc/(FULL[sub]||150)*100).toFixed(0);
  const rel=(s.w||[]).includes(sub), skew=(s.wx||[]).includes(sub);
  const wtxt=`${rel?' · 成绩差':''}${skew?' · 偏科':''}`;
  return `<td class="num sc-sub" style="--sc:${SCOL[sub]}" title="${sub} ${sc}分 · 班内第${rk??'—'}名 · 得分率${rate}%${wtxt}">
    <span class="sc-sub-v" style="color:${SCOL[sub]}">${sc}</span><span class="sc-sub-r">#${rk??'—'}</span>${weakMark(s,sub)}</td>`;
}
function scRows(){
  let list=stu().filter(s=>SC.f==="all"||s.e===SC.f);
  if(SC.q)list=list.filter(s=>s.n.includes(SC.q));
  const cmp={r:(a,b)=>(a.r??9e4)-(b.r??9e4),z:(a,b)=>(b.z??-1)-(a.z??-1),l:(a,b)=>(a.l??9e4)-(b.l??9e4),p:(a,b)=>(b.p??-999)-(a.p??-999)};
  list=list.slice().sort(cmp[SC.sort]);
  const subs=SUBJ_SCORED;
  return list.map((s,i)=>`<tr class="rowc" onclick="scDetail('${s.n}')"><td class="num">${i+1}</td><td><b>${s.n}</b>${tgtStar(s.n)}</td><td class="num"><b>${s.z??"—"}</b></td><td class="num">${s.r??"—"}</td><td class="num">${s.l??"—"}</td>${subs.map(sub=>scSubCell(s,sub)).join("")}<td>${badge(s.e)}</td><td class="num">${progTag(s.p)}</td></tr>`).join("");
}
function scApply(){
  const tb=document.getElementById("scTbody");
  if(tb){
    const y=window.scrollY;
    tb.innerHTML=scRows();
    window.scrollTo(0,y);                 /* 结果变短时尽量守住滚动位置，避免页面高度收缩带来的跳动 */
    return;                              /* 输入框、工具栏、滚动位置全部原样保留 */
  }
  if(CUR==="sc")refresh();
}
/* 成绩详情：点学生行弹出，逐科显示分数/满分、得分率、班内名次、班均差、较上场Δ分Δ名 */
let SC_DETAIL_NAME=null;
function scDetail(name){
  const s=(DATA.exams[CUR_EXAM].students||[]).find(x=>x.n===name);if(!s)return;
  SC_DETAIL_NAME=name;
  const exs=EXAMS(),i=exs.indexOf(CUR_EXAM),base=exs[i-1]||null;
  const meta=[];
  if(s.r!=null)meta.push(`班内第 <b>${s.r}</b> 名`);
  if(s.l!=null)meta.push(`理科第 <b>${s.l}</b> 名`);
  if(s.p!=null&&s.p!==0)meta.push(s.p>0?`较上场进步 <b>${s.p}</b> 名`:`较上场退步 <b>${-s.p}</b> 名`);
  document.getElementById("sdName").textContent=name;
  document.getElementById("sdMeta").innerHTML=`${CUR_EXAM} · 总分 <b>${s.z??'—'}</b>${meta.length?' · '+meta.join(' · '):''}`;
  const curM={},baseM={};SUBJ_SCORED.forEach(sub=>{curM[sub]=rankMap(CUR_EXAM,sub);if(base)baseM[sub]=rankMap(base,sub);});
  let rows=SUBJ_SCORED.map(sub=>{
    const sc=s.s?.[sub],full=FULL[sub]||150,rk=curM[sub][name],avg=DATA.exams[CUR_EXAM].stats.subAvg?.[sub];
    const rel=(s.w||[]).includes(sub), skew=(s.wx||[]).includes(sub);
    const weakTagTxt=rel&&skew?'<span style="color:#7c3aed;font-size:10px">弱科+偏科</span>':rel?'<span style="color:#ef4444;font-size:10px">弱科</span>':skew?'<span style="color:#7c3aed;font-size:10px">偏科</span>':'';
    let delta='';
    if(base){
      const bs=(DATA.exams[base].students||[]).find(x=>x.n===name);
      const bsc=bs?.s?.[sub],brk=baseM[sub][name];
      const dSc=(sc!=null&&bsc!=null)?sc-bsc:null;
      const dRk=(rk!=null&&brk!=null)?brk-rk:null;   /* 名次前移为正 */
      const bits=[];
      if(dSc!=null)bits.push(`Δ分 <b class="${dSc>0?'tag-up':dSc<0?'tag-down':''}">${dSc>0?'+':''}${dSc}</b>`);
      if(dRk!=null)bits.push(`Δ名 <b class="${dRk>0?'tag-up':dRk<0?'tag-down':''}">${dRk>0?'↑':dRk<0?'↓':''}${dRk?Math.abs(dRk):'—'}</b>`);
      delta=bits.length?`较上场：${bits.join(' ｜ ')}`:'';
    }
    if(sc==null||isNaN(sc))return `<div class="sd-row" style="--sc:#cbd5e1"><div class="sd-row-top"><span class="sd-ico">—</span><span class="sd-nm">${sub}</span><span class="sd-sc" style="margin-left:auto;color:#94a3b8">—</span></div></div>`;
    const rate=+(sc/full*100).toFixed(1);
    const diff=avg!=null&&!isNaN(avg)?sc-avg:null;
    return `<div class="sd-row" style="--sc:${SCOL[sub]}">
      <div class="sd-row-top">
        <div class="sd-row-hd">
          <span class="sd-ico">${sub[0]}</span>
          <div><div class="sd-nm">${sub}${weakTagTxt?' '+weakTagTxt:''}</div>
          <div class="sd-rank">班内第 <b>${rk??'—'}</b> 名${diff!=null?" · "+(diff>=0?"高于":"低于")+"班均 <b>"+Math.abs(+diff.toFixed(1))+"</b>":""}</div></div>
        </div>
        <div class="sd-sc">${sc}<small>/${full}</small></div>
      </div>
      <div class="sd-metrics"><span>得分率 <b>${rate}%</b></span>${delta?`<span>${delta}</span>`:''}</div>
    </div>`;
  }).join('');
  document.getElementById("sdBody").innerHTML=`<div class="sd-sec">各科成绩 · 班内名次 · 较上场（${base||'—'}）</div>${rows}`;
  const btn=document.getElementById("sdProfileBtn");btn.onclick=()=>{scDetailClose();jumpStu(name);};
  document.getElementById("scDetailMask").classList.add("show");
}
function scDetailClose(){document.getElementById("scDetailMask").classList.remove("show");SC_DETAIL_NAME=null;}
function vScores(){
  let h=`<div class="card"><div class="toolbar sc-toolbar">
    <input class="sel" id="scq" placeholder="🔍 搜索姓名" value="${esc(SC.q)}" autocomplete="off" inputmode="search" enterkeyhint="search" oninput="SC.q=this.value;if(!SC._ime)scApply()">
    <select class="sel" onchange="SC.f=this.value;scApply()">
      <option value="all" ${SC.f==="all"?"selected":""}>全部状态</option>
      ${Object.keys(EDGE).map(k=>`<option value="${k}" ${SC.f===k?"selected":""}>${EDGE[k]}</option>`).join("")}
    </select>
    <select class="sel" onchange="SC.sort=this.value;scApply()">
      <option value="r" ${SC.sort==="r"?"selected":""}>按班排</option>
      <option value="z" ${SC.sort==="z"?"selected":""}>按总分</option>
      <option value="l" ${SC.sort==="l"?"selected":""}>按理科名次</option>
      <option value="p" ${SC.sort==="p"?"selected":""}>按进步幅度</option>
    </select></div>
  <div class="scroll-tip">← 左右滑动查看各科分数/名次（角标 #班名）→</div>
  <div class="tbl-wrap"><table><thead><tr><th class="num" style="min-width:30px">#</th><th style="min-width:64px">姓名</th><th class="num">总分</th><th class="num" title="班内名次">班排</th><th class="num" title="年级理科名次">理科名次</th>${SUBJ_SCORED.map(sub=>`<th class="num sc-th" style="color:${SCOL[sub]}">${sub}</th>`).join("")}<th>状态</th><th class="num">vs上场</th></tr></thead><tbody id="scTbody">${scRows()}</tbody></table></div>
  <div class="note" style="margin-top:6px;font-size:11px">各科格：<b>分数</b> + <span style="color:#64748b">#班内名次</span>，<span style="color:#ef4444">弱</span>=薄弱科；<b>点学生姓名</b>看该科得分率/班均差/进退详情。</div></div>`;
  return h;
}

/* ---------- 一生一档 ---------- */
/* 座位定位 */
function seatPos(name){
  const st=seatData(); if(!st)return null;
  const i=st.front.indexOf(name);
  if(i>=0)return {txt:`讲台前（${i===0?"左":"右"}）`};
  for(const r of (st.rows||[])){
    const idx=r.slice(1).indexOf(name);
    if(idx>=0)return {txt:`${r[0]}·左起第${idx+1}位`};
  }
  return null;
}
/* 一生一档综合诊断 */
function profileDiag(s){
  const cur=CUR_EXAM, subs=SUBJ_SCORED.filter(x=>s.s[x]!=null);
  const rate=sub=>+(s.s[sub]/FULL[sub]*100).toFixed(1);
  const rk=sub=>{const m=rankMap(cur,sub);return m[s.n]!=null?m[s.n]:null;};
  let best=subs[0],worst=subs[0];
  subs.forEach(sub=>{if(rate(sub)>rate(best))best=sub;if(rate(sub)<rate(worst))worst=sub;});
  const seg=[];
  if(s.r!=null)seg.push(`班内第 <b>${s.r}</b> 名`);
  if(s.l!=null)seg.push(`理科第 <b>${s.l}</b> 名`);
  let prog='';
  if(s.p!=null)prog=s.p>0?`较上场 <b class="tag-up">进步 ${s.p} 名</b> 👏`:s.p<0?`较上场 <b class="tag-down">退步 ${-s.p} 名</b>`:`较上场 <b>持平</b>`;
  /* 口径说明：最强/最弱按「得分率」排（各科满分不同，绝对分不可比）；弱科角标 s.w 另按班内后1/4名次。
     两者可能不一致，文案须标清口径，避免老师误以为「薄弱=班内名次最差却没角标」。 */
  const bestTxt=best?`得分率最高 <b style="color:${SCOL[best]}">${best}</b>（班内第${rk(best)}，${rate(best)}%）`:'';
  const weakTxt=worst&&worst!==best?`得分率最低 <b style="color:${SCOL[worst]}">${worst}</b>（班内第${rk(worst)}${((s.w||[]).includes(worst))?'，弱科⚠':''}）`:'';
  const edgeMap={y:"已稳达本一，保持优势",u:"已达本一·线上10分踩线，稳住优势",d:"未达本一·线下10分临界，冲刺突破",b:"达本科线",n:"未达本科，需重点关注",x:"暂无成绩数据"};
  return {loc:seg.join(' · '),prog,bestTxt,weakTxt,edge:edgeMap[s.e]||'',best,worst};
}
/* 达本轨迹一句话（诊断小结用） */
function edgeTrailTxt(s){
  const ev=examStuE(s.n), exs=EXAMS();
  const items=exs.map((e,i)=>ev[i]?`<b>${EDGE[ev[i]]}</b>`:null).filter(Boolean);
  if(items.length<=1) return s.e&&EDGE[s.e]?`<b>${EDGE[s.e]}</b>`:`—`;
  return items.join(' <span style="color:#94a3b8">→</span> ');
}
/* 圆角矩形辅助 */
function rr(c,x,y,w,h,r){if(w<2*r)r=w/2;if(h<2*r)r=h/2;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
/* 分享家长查询页（生成 parent.html 链接 + 二维码 + 复制） */
function shareLinkURL(){try{return new URL('parent.html', location.href).href;}catch(e){return location.origin+location.pathname.replace(/[^/]*$/,'')+'parent.html';}}
function shareLinkShow(){
  if(PARENT)return;
  const url=shareLinkURL();
  document.getElementById('slLink').textContent=url;
  const qr=document.getElementById('slQR'), err=document.getElementById('slQRErr');
  qr.style.display='block'; err.style.display='none';
  qr.onload=()=>{qr.style.display='block';err.style.display='none';};
  qr.onerror=()=>{qr.style.display='none';err.style.display='block';};
  qr.src='https://api.qrserver.com/v1/create-qr-code/?size=196x196&margin=8&data='+encodeURIComponent(url);
  document.getElementById('shareLinkMask').classList.add('show');
}
function shareLinkClose(){document.getElementById('shareLinkMask').classList.remove('show');}
function shareLinkOpen(){const url=document.getElementById('slLink').textContent;if(url)window.open(url,'_blank');}
/* 下载查询海报：canvas 绘制标题/二维码/说明，输出 750×1180 PNG（无网络时用已加载的二维码兜底） */
async function shareLinkDownload(){
  const url=document.getElementById('slLink').textContent;
  if(!url){toast('链接未生成');return;}
  const api='https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=16&data='+encodeURIComponent(url);
  const fname='高三16班家长查询海报.png';
  const F='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  const draw=qr=>{
    const W=750,H=1180,c=document.createElement('canvas');c.width=W;c.height=H;
    const x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1e3a8a');g.addColorStop(.55,'#4338ca');g.addColorStop(1,'#7c3aed');
    x.fillStyle=g;x.fillRect(0,0,W,H);
    x.save();x.globalAlpha=.12;x.fillStyle='#fff';
    x.beginPath();x.arc(70,110,190,0,Math.PI*2);x.fill();
    x.beginPath();x.arc(700,1080,230,0,Math.PI*2);x.fill();x.restore();
    x.textAlign='center';
    x.fillStyle='#fff';x.font='800 46px '+F;x.fillText('高三16班 · 家长成绩查询',W/2,150);
    x.globalAlpha=.88;x.font='400 24px '+F;x.fillText('输入孩子姓名，查看成绩 · 排名 · 学情',W/2,200);x.globalAlpha=1;
    x.save();x.shadowColor='rgba(15,23,42,.28)';x.shadowBlur=28;x.shadowOffsetY=12;
    x.fillStyle='#fff';rr(x,75,248,600,650,32);x.fill();x.restore();
    x.fillStyle='#fff';x.fillRect(135,292,480,480);x.drawImage(qr,135,292,480,480);
    x.fillStyle='#4338ca';x.font='700 25px '+F;x.fillText('首次查询即锁定本人成绩',W/2,825);
    x.fillStyle='#64748b';x.font='400 20px '+F;x.fillText('不能切换查询其他同学 · 成绩请勿外传',W/2,866);
    x.fillStyle='rgba(255,255,255,.94)';x.font='600 21px '+F;x.fillText('扫码或复制链接打开 · 高三16班班级工作台',W/2,1022);
    x.globalAlpha=.72;x.font='400 16px '+F;x.fillText('数据以工作台最新发布为准',W/2,1060);x.globalAlpha=1;
    return new Promise(res=>x.canvas.toBlob(res,'image/png'));
  };
  let qr;
  try{
    const r=await fetch(api,{mode:'cors'});if(!r.ok)throw 0;
    const b=await r.blob();
    qr=await (window.createImageBitmap?createImageBitmap(b):new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(b);}));
  }catch(e){qr=document.getElementById('slQR');}
  try{
    const blob=await draw(qr);
    if(!blob)throw 0;
    const a=document.createElement('a'),u=URL.createObjectURL(blob);
    a.href=u;a.download=fname;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},1500);
    toast('查询海报已下载 ✅');
  }catch(e){toast('海报生成失败，请稍后重试');}
}
function shareLinkCopy(){
  const url=document.getElementById('slLink').textContent;
  if(!url){toast('链接未生成');return;}
  const done=()=>toast('链接已复制，去家长群粘贴吧 👍');
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(done).catch(()=>fallbackCopy(url,done));}
  else fallbackCopy(url,done);
}
function fallbackCopy(text,cb){
  const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.top='-9999px';ta.style.opacity='0';
  document.body.appendChild(ta);ta.focus();ta.select();
  try{document.execCommand('copy');cb&&cb();}catch(e){toast('复制失败，请长按链接手动复制');}
  document.body.removeChild(ta);
}
/* 各科明细（历次对比表） */
function subjDetailTable(s,best,worst){
  const exs=EXAMS(),iC=exs.indexOf(CUR_EXAM),iB=Math.max(0,iC-1),baseE=exs[iB],curE=CUR_EXAM,cls=stu();
  const list=SUBJ_SCORED.filter(x=>s.s[x]!=null);
  if(!list.length)return '';
  let rows='';
  list.forEach(sub=>{
    const allv=cls.filter(x=>x.s[sub]!=null).map(x=>x.s[sub]);
    const mn=Math.min.apply(null,allv),mx=Math.max.apply(null,allv);
    const vals=examStuSubj(s.n,sub),rks=examStuSubjRank(s.n,sub);
    const bV=vals[iB],curV=vals[iC],curRk=rks[iC],bRk=rks[iB];
    const curRate=curV!=null?+(curV/FULL[sub]*100).toFixed(1):null;
    const cavg=EX().stats.subAvg[sub];
    const diff=(curV!=null&&cavg!=null)?+(curV-cavg).toFixed(1):null;
    const dScore=(bV!=null&&curV!=null)?+(curV-bV).toFixed(1):null;
    const dRank=(bRk!=null&&curRk!=null)?(bRk-curRk):null;
    const isBest=best===sub,isWorst=worst===sub;
    const cls2=isBest?'best':(isWorst?'worst':'');
    const score=curV!=null?`<td><span class="sc" style="background:${heatColor(curV,mn,mx)}">${curV}</span></td>`:'<td>—</td>';
    const dSc=dScore!=null?`<td class="${dScore>=0?'tag-up':'tag-down'}">${dScore>0?'+':''}${dScore}</td>`:'<td>—</td>';
    const dRk=dRank!=null?`<td class="${dRank>0?'tag-up':(dRank<0?'tag-down':'')}">${dRank>0?'+'+dRank:(dRank<0?dRank:'0')}</td>`:'<td>—</td>';
    rows+=`<tr class="${cls2}"><td class="sname" style="color:${SCOL[sub]}">${sub}${isBest?' 🏆':''}${isWorst?' ⚠':''}</td><td>${bV!=null?bV:'—'}</td>${score}<td>${curRate!=null?curRate+'%':'—'}</td><td>${curRk!=null?'第'+curRk:'—'}</td><td class="${diff!=null?(diff>=0?'tag-up':'tag-down'):''}">${diff!=null?(diff>0?'+':'')+diff:'—'}</td>${dSc}${dRk}</tr>`;
  });
  return `<div class="card"><h3>各科明细（历次对比）</h3><div style="overflow-x:auto"><table class="subj-table"><thead><tr><th>学科</th><th>上场分</th><th>${curE}</th><th>得分率</th><th>班内排名</th><th>班均差</th><th>Δ分</th><th>Δ名</th></tr></thead><tbody>${rows}</tbody></table></div><div class="note" style="margin-top:6px">色块=当前场分数（绿优红弱）；班均差=当前分−当前班均；Δ分/Δ名=对比<b>上一场（${shortEx(baseE)}）</b>的变化（Δ名&gt;0 表示名次前移）。</div></div>`;
}
/* 本机留存档案（培优/谈心/作业/积分） */
function localArchiveCard(name){
  const PY=LS("g16_py",{}),py=PY[name]||{peiyou:0,bucha:0,note:"",log:[]};
  const CH=LS("g16_chat",[]).filter(c=>c.name===name);
  const HW=LS("g16_hw",[]);
  let hwDone=0,undone=[];
  HW.forEach(h=>{if((h.done||[]).includes(name))hwDone++;else undone.push(`${h.date||""} ${h.subject||""}`);});
  const PT=LS("g16_pt",[]).filter(e=>e.name===name);
  const ptSum=PT.reduce((a,e)=>a+(e.delta||0),0);
  const hasAny=(py.peiyou||py.bucha||py.note||(py.log&&py.log.length)||CH.length||HW.length||PT.length);
  if(!hasAny)return `<div class="card"><h3>🗂 本机留存档案</h3><div class="empty" style="padding:14px 0">本机暂无该生的培优 / 谈心 / 作业 / 积分记录</div></div>`;
  let b='';
  if(py.peiyou||py.bucha||py.note||(py.log&&py.log.length)){
    const log=(py.log&&py.log.length)?py.log.slice().reverse().slice(0,4).map(e=>`<div class="arc-item">· ${esc((e.t||"").slice(5))} ${e.type==="peiyou"?"培优":"补差"} <span style="color:${pySubColor(pySubOf(e))};font-weight:700">[${esc(pySubOf(e))}]</span></div>`).join(""):"";
    const dist=pySubDist(py);
    b+=`<div class="arc-block"><div class="arc-h">🌟 培优补差 <span class="cnt">培优 ${py.peiyou||0} · 补差 ${py.bucha||0}</span></div>${py.note?`<div class="arc-note">📌 ${esc(py.note)}</div>`:""}${log}${dist?'<div class="py-dists" style="margin-top:5px">📚 '+dist+'</div>':""}</div>`;
  }
  if(CH.length){
    const items=CH.slice().reverse().slice(0,4).map(c=>`<div class="arc-item">· <b>${esc(c.date||"")}</b> ${esc(c.type||"")}：${esc(c.text||"")}${c.follow?` → 跟进：${esc(c.follow)}`:""}</div>`).join("");
    b+=`<div class="arc-block"><div class="arc-h">💬 谈心谈话 <span class="cnt">${CH.length} 次</span></div>${items}</div>`;
  }
  if(HW.length){
    const un=undone.length?`<div class="arc-item muted">未交 ${undone.length} 次：${esc(undone.join("、"))}</div>`:`<div class="arc-item tag-up">作业全部已交 ✅</div>`;
    b+=`<div class="arc-block"><div class="arc-h">📝 作业 <span class="cnt">已交 ${hwDone}/${HW.length}</span></div>${un}</div>`;
  }
  if(PT.length){
    const items=PT.slice().reverse().slice(0,5).map(e=>`<div class="arc-item">· ${esc(e.reason||e.source||"")} <span class="${e.delta>0?'tag-up':'tag-down'}">${e.delta>0?'+':''}${e.delta} 分</span></div>`).join("");
    b+=`<div class="arc-block"><div class="arc-h">💯 积分 <span class="cnt">累计 ${ptSum>0?'+':''}${ptSum}</span></div>${items}</div>`;
  }
  return `<div class="card"><h3>🗂 本机留存档案</h3><div class="local-arc">${b}<div class="note" style="margin-top:8px">以上仅存于本机浏览器，换设备需重新导入备份。</div></div></div>`;
}
function parentCandBtns(cands){
  return cands.slice(0,10).map(n=>`<button class="c" onclick="parentBind('${esc(n)}');go('pf')">${esc(n)}</button>`).join('');
}
/* 智能输入：边打边出候选，点一下即查询并锁定本机 */
function parentSuggest(){
  if(LOCK_STU)return;
  const inp=document.getElementById('pqInput'),box=document.getElementById('pqCands');
  if(!inp||!box)return;
  const v=(inp.value||'').trim();
  if(!v){box.innerHTML='';return;}
  const cands=allStudentNames().filter(n=>n.includes(v));
  box.innerHTML=cands.length?parentCandBtns(cands):'<div class="pq-hint">未找到该学生，请核对姓名</div>';
}
function parentQuery(){
  if(LOCK_STU){toast('本机已绑定学生成绩，如需更换请先解除绑定');return;}
  const inp=document.getElementById('pqInput');
  const v=(inp&&inp.value||'').trim();
  if(!v){toast('请输入学生姓名');return;}
  const cands=allStudentNames().filter(n=>n.includes(v));
  const box=document.getElementById('pqCands');
  if(cands.length===1){parentBind(cands[0]);go('pf');return;}
  if(cands.length>1){if(box)box.innerHTML=parentCandBtns(cands);return;}
  if(box)box.innerHTML='<div class="pq-hint">未找到该学生，请核对姓名</div>';
}
/* ---------- 目标生页（2026-12 年级按加权综合排名重定：进班20%/期初20%/期中40%/四次月考各5%） ----------
   名单由年级 Excel 注入 DATA.meta.targets（★本一=理科前500/文科前100，☆本科=理科前1000/文科前200）。
   老师可在本页增减/升降（本机覆盖表 g16_targets.ov，8班自动 g8_）；家长版不注入名单、不显示本页。 */
const TGT_KEY="g16_targets";
function tgtBase(){ return (DATA.meta&&DATA.meta.targets)||[]; }
function tgtWork(){
  const ov=LS(TGT_KEY,{}).ov||{}, map={};
  tgtBase().forEach(x=>{ map[x.n]=Object.assign({},x); });
  Object.entries(ov).forEach(([n,v])=>{
    if(!v||(!v.yi&&!v.ben)){delete map[n];return;}
    map[n]=Object.assign({},map[n]||{n:n,avg:null,rank:null},v,{ov:true});
  });
  return Object.keys(map).map(n=>map[n]).sort((a,b)=>((a.rank||99999)-(b.rank||99999)));
}
function tgtOf(n){ return tgtWork().find(x=>x.n===n)||null; }
/* 本一目标生名字后的黄色五角星⭐：历史版本靠考试数据里的 s.m 字段标记，接入年级新名单后
   buildExamFromRows 写死 x.m=0 导致星星全部消失。改为动态读目标生名单，本机增减也实时同步。 */
const TGT_STAR=' <span title="本一目标生">⭐</span>';
function tgtStar(n){ const t=tgtOf(n); return (t&&t.yi)?TGT_STAR:""; }
function tgtSet(n,yi,ben){
  const all=LS(TGT_KEY,{}), ov=all.ov||{}; ov[n]={yi:!!yi,ben:!!ben}; all.ov=ov;
  LSset(TGT_KEY,all); refresh(); toast(`✅ ${n} 已更新目标生标记`);
}
async function tgtReset(){
  if(!await cfmWait("放弃本机对目标生名单的所有增减，恢复为年级下发的原始名单？"))return;
  LSset(TGT_KEY,{}); refresh(); toast("↩ 已恢复年级原始名单");
}
function tgtExport(){
  const all=tgtWork(), yi=all.filter(x=>x.yi), ben=all.filter(x=>x.ben);
  const fmt=x=>[x.n,x.id||"",x.avg!=null?x.avg:"",x.rank!=null?x.rank:"",x.ov?"手动调整":"年级名单"];
  xlsxDownload(`目标生名单_${todayStr()}.xlsx`,[
    {name:"本一目标生",rows:[["姓名","考号","综合均分","综合排名","来源"]].concat(yi.map(fmt))},
    {name:"本科目标生",rows:[["姓名","考号","综合均分","综合排名","来源"]].concat(ben.map(fmt))}
  ]);
  toast("📊 目标生名单已导出");
}
function vTargets(){
  const all=tgtWork(), yi=all.filter(x=>x.yi), ben=all.filter(x=>x.ben);
  const addable=roster().filter(n=>!all.some(x=>x.n===n)).sort();
  let h=`<div class="card" style="background:linear-gradient(135deg,#eef2ff,#faf5ff);border:1px solid #c7d2fe">
    <div style="font-weight:800;color:#4338ca;font-size:14px">🎖 目标生名单 · ${CLS||"高三16班"}</div>
    <div style="font-size:11.5px;color:#64748b;margin-top:4px">按进班20% + 期初20% + 期中40% + 四次月考各5% 加权综合排名重定。后期复习请重点关注这两个群体，可按需增减。</div>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
      <span class="hchip">★ 本一目标 <b>${yi.length}</b> 人</span>
      <span class="hchip">☆ 本科目标 <b>${ben.length}</b> 人</span>
      <span class="hchip">在册 ${roster().length} 人</span>
    </div></div>`;
  const tbl=(list,type)=>{
    if(!list.length)return `<div class="empty">暂无${type}目标生</div>`;
    return `<div style="overflow-x:auto"><table class="tt tg-tbl"><thead><tr><th>姓名</th><th>均分</th><th>排名</th><th>操作</th></tr></thead><tbody>`+
      list.map(x=>`<tr><td><b>${x.n}</b>${tgtStar(x.n)}${x.ov?' <span style="color:#7c3aed;font-size:10px">手动</span>':""}</td>
        <td>${x.avg!=null?x.avg:"—"}</td><td>${x.rank!=null?x.rank:"—"}</td>
        <td class="tg-act">${type==="本一"?`<button class="tg-btn" onclick="tgtSet('${x.n}',false,true)">降本科</button>`:`<button class="tg-btn" onclick="tgtSet('${x.n}',true,true)">升本一</button>`}
        <button class="tg-btn ghost" onclick="tgtSet('${x.n}',false,false)">移除</button></td></tr>`).join("")+
      `</tbody></table></div>`;
  };
  h+=`<div class="card"><h3>★ 本一目标生（${yi.length}）</h3>${tbl(yi,"本一")}</div>`;
  h+=`<div class="card"><h3>☆ 本科目标生（${ben.length}）</h3>${tbl(ben,"本科")}</div>`;
  h+=`<div class="card"><h3>➕ 增减目标生</h3><div class="toolbar">
    <select class="sel" id="tgtAdd" style="flex:1"><option value="">选择学生（${addable.length}）</option>${addable.map(n=>`<option value="${n}">${n}</option>`).join("")}</select>
    <button class="sel" onclick="const n=document.getElementById('tgtAdd').value;if(n)tgtSet(n,true,true)">加本一</button>
    <button class="sel" onclick="const n=document.getElementById('tgtAdd').value;if(n)tgtSet(n,false,true)">加本科</button>
    </div><div class="toolbar" style="margin-top:8px">
    <button class="sel" onclick="tgtExport()">📊 导出名单 Excel</button>
    <button class="sel" onclick="tgtReset()">↩ 恢复年级名单</button>
    </div><div class="note" style="margin-top:6px">增减只影响本机的目标生标记，不改动成绩与排名；家长查询页不显示目标生身份。</div></div>`;
  return h;
}

function vProfile(){
  const names=stu().map(s=>s.n);
  let s=CUR_STU?byN(CUR_STU):null;
  /* 本机绑定锁定态：不渲染姓名切换输入框/学生候选，家长只能看自己孩子 */
  let h;
  if(LOCK_STU){
    h=`<div class="card" style="background:linear-gradient(135deg,#eef2ff,#faf5ff);border:1px solid #c7d2fe">
      <div style="display:flex;align-items:center;gap:8px;font-weight:800;color:#4338ca;font-size:13.5px">
        <span style="font-size:16px">🔒</span> ${LOCK_STU} 的成绩查询
        <span style="margin-left:auto;font-size:11px;font-weight:600;color:#6366f1">本机已锁定</span>
      </div>
      <div style="font-size:11.5px;color:#64748b;margin-top:5px">已永久锁定本机，不能切换查询其他同学；成绩信息请勿外传。</div>
    </div>`;
  }else{
    h=`<div class="card"><div class="toolbar"><input class="sel" list="stul" id="stuSel" placeholder="🔍 输入或选择学生姓名" value="${CUR_STU||""}" style="flex:1">
    <datalist id="stul">${names.map(n=>`<option value="${n}">`).join("")}</datalist>
    <button class="sel" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700;cursor:pointer" onclick="const v=document.getElementById('stuSel').value.trim();if(byN(v)){CUR_STU=v;go('pf')}">查看</button>
    <button class="sel pf-share" style="margin-left:6px;white-space:nowrap" onclick="shareLinkShow()">📤 分享查询页</button></div></div>`;
  }
  if(!s){
    if(PARENT){
      h=`<div class="pq-card"><div class="pq-title">📊 高三(16)班 成绩查询</div><div class="pq-sub">输入孩子姓名，查完成绩后自动锁定，不能切换查询其他同学</div><input class="pq-input" id="pqInput" placeholder="请输入学生姓名" autocomplete="off" oninput="parentSuggest()" onkeydown="if(event.key==='Enter')parentQuery()"><button class="pq-btn" onclick="parentQuery()">查询成绩</button><div class="pq-cands" id="pqCands"></div><div class="pq-hint">本页面仅供家长了解孩子学情，成绩信息请勿外传</div></div>`;
      return h;
    }
    return h+`<div class="empty">👆 请先选择一名学生</div>`;
  }
  h+=profileDetailHTML(s);
  return h;
}
/* 学生详情主体（一生一档 / 谈心页共用同一份）：现把完整一生一档搬进谈心页，老师先看成绩再谈话。
   PFX=图表 id 前缀（谈心页用 pf 前缀，避免与档案页同屏 id 冲突）；颜色学生暖橙 vs 班均深蓝，对比鲜明。 */
function profileDetailHTML(s,PFX){
  PFX=PFX||"";
  let h="";
  const q=EX().histQ[s.n];
  const dz=q&&q.z!=null&&s.z!=null?`<span class="tag-up" style="font-size:15px">${s.z>=q.z?"▲ +":"▼ "}${Math.abs(s.z-q.z).toFixed(1)}分</span>`:"";
  const dp=q&&q.r!=null&&s.r!=null?progTag(q.r-s.r):"";
  const seat=seatPos(s.n);
  const dg=profileDiag(s);
  let tags="";
  if(s.m)tags+=`<span class="pf-tag">⭐ 目标生</span>`;
  /* 年级重定的目标生身份（★本一/☆本科），仅教师版显示；家长版不注入名单 */
  if(!PARENT){ const _tg=tgtOf(s.n);
    if(_tg&&_tg.yi)tags+=`<span class="pf-tag" style="background:#dc2626;color:#fff">★ 本一目标</span>`;
    else if(_tg&&_tg.ben)tags+=`<span class="pf-tag" style="background:#0891b2;color:#fff">☆ 本科目标</span>`;
  }
  if(s.w&&s.w.length)tags+=`<span class="pf-tag">⚠ 弱科 ${s.w.join("/")}</span>`;
  /* 偏科为班内相对排名概念，仅教师版显示（家长版不外发） */
  if(!PARENT&&s.wx&&s.wx.length)tags+=`<span class="pf-tag" style="background:#7c3aed;color:#fff">偏科 ${s.wx.join("/")}</span>`;
  if(s.p!=null&&s.p>=3)tags+=`<span class="pf-tag">🚀 进步 ${s.p} 名</span>`;
  h+=`<div class="card" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff">
    <div style="display:flex;align-items:center;gap:14px">
      <div style="width:56px;height:56px;border-radius:16px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900">${s.n[0]}</div>
      <div style="flex:1"><div style="font-size:20px;font-weight:900">${s.n} ${badge(s.e)}</div>
      <div style="font-size:12px;opacity:.9;margin-top:3px">考号 ${s.k||"—"} · ${CUR_EXAM}${seat?` · 🪑 ${seat.txt}`:""}</div></div>
    </div>${tags?`<div class="pf-tags">${tags}</div>`:""}</div>`;
  if(s.z==null)return h+`<div class="card"><div class="empty">本次考试无成绩数据</div></div>`;
  h+=`<div class="grid3">
    ${kpi(s.z,"总分(赋分)", dz?`${dz}<br>上场 ${q.z}分`:"")}
    ${kpi(s.r,"班内名次", dp?`上场第${q.r}名 ${dp}`:"")}
    ${kpi(s.l??"—","理科名次","")}
  </div>`;
  h+=`<div class="diag">
    <div class="row"><b>📌 当前定位：</b>${dg.loc}${dg.prog?` · ${dg.prog}`:""}</div>
    <div class="row"><b>💪 强弱学科：</b>${dg.bestTxt}${dg.weakTxt?`；${dg.weakTxt}`:""}</div>
    <div class="row"><b>🎯 达本轨迹：</b>${edgeTrailTxt(s)}</div>
  </div>`;
  { const ev=examStuE(s.n), exs=EXAMS();
    if(ev.some(v=>v!=null)){
      const rk=examStuRank(s.n);   /* 名次口径：与顶部班内名次卡片一致（名次数字变小=进步） */
      const nodes=exs.map((e,i)=>{const v=ev[i];const st=(DATA.exams[e].students||[]).find(x=>x.n===s.n);const z=st&&st.z!=null?st.z:'—';let chg='';if(i>0&&rk[i-1]!=null&&rk[i]!=null){const r0=rk[i-1],r1=rk[i];chg=r1<r0?`<div class="et-chg up">▲ 进步</div>`:r1>r0?`<div class="et-chg dn">▼ 下滑</div>`:`<div class="et-chg">— 持平</div>`;}return `<div class="et-node"><div class="et-exam">${e}</div>${badge(v||'x')}<div class="et-z">${z}分</div>${chg}</div>`;}).join('<div class="et-arrow">→</div>');
      h+=`<div class="card"><h3>🎯 达本轨迹</h3><div class="et-track">${nodes}</div><div class="note" style="margin-top:8px">节点为该生每场考试的<b>达本状态</b>（各场按当次本一/本科线判定）。<b>▲进步/▼下滑按班内名次环比</b>（名次数字变小=进步），与顶部班内名次口径一致；达本状态会因各场分数线不同而变化，可能与名次涨跌不同步。班内名次<b>统一按当前${CLS.replace(/^高三|班$/g,"")}口径</b>（含高二四场，均在现班${stu().length}人内排名）。</div></div>`;
    }
  }
  const zrk=examStuRank(s.n),zgl=examStuL(s.n);
  if(zrk.some(v=>v!=null)){
    h+=`<div class="panel"><div class="panel-h"><span>${s.n} · 班内排名走势</span><span class="panel-tag">线越高=名次越前（进步↑）</span></div>
      <div>${scCv(PFX+"cvRank",172)}</div>${chartLegend([{name:"班内排名",color:"#c00000"}])}
      <div class="note" style="margin-top:2px">折线为该生<b>班级名次</b>（数字越小越好），<b>点旁数字=当次班内名次</b>：<b>名次 1 在最上方</b>，线往<b>上</b>走=名次提升（进步）👍。</div></div>`;
    chartDraw(PFX+"cvRank",{labels:EXAMS(),invertY:true,showVal:true,series:[{name:"班内排名",color:"#c00000",data:zrk}]},drawLineChart);
  }
  if(zgl.some(v=>v!=null)){
    h+=`<div class="panel"><div class="panel-h"><span>${s.n} · 年级排名走势（理科名次）</span><span class="panel-tag">线越高=位次越前（进步↑）</span></div>
      <div>${scCv(PFX+"cvGrade",172)}</div>${chartLegend([{name:"年级排名",color:"#1e3a8a"}])}
      <div class="note" style="margin-top:2px">年级为<b>理科名次</b>（数百名量级），<b>点旁数字=当次年级名次</b>，<b>名次 1 在最上方</b>：线往<b>上</b>走=年级位次前移。</div></div>`;
    chartDraw(PFX+"cvGrade",{labels:EXAMS(),invertY:true,showVal:true,series:[{name:"年级排名",color:"#1e3a8a",data:zgl}]},drawLineChart);
  }
  h+=`<div class="card"><h3>各科成绩（对比班级均分）</h3>`;
  SUBJ_SCORED.forEach(sub=>{
    const v=s.s[sub],avg=EX().stats.subAvg[sub],full=FULL[sub];
    if(v==null)return;
    const pct=Math.min(100,v/full*100),apct=Math.min(100,avg/full*100);
    const weak=(s.w||[]).includes(sub);
    const skew=!PARENT&&(s.wx||[]).includes(sub);
    const isBest=dg.best===sub,isWorst=dg.worst===sub;
    const diff=+(v-avg).toFixed(1);
    h+=`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
      <span><b style="color:${SCOL[sub]}">${sub}</b>${weak?' <span class="badge" style="background:#ffebee;color:var(--red);font-size:10px">弱</span>':""}${skew?' <span class="badge" style="background:#f3e8ff;color:#7c3aed;font-size:10px">偏</span>':""}${isBest?' <span class="badge" style="background:#e8f5e9;color:#2e7d32;font-size:10px">🏆最强</span>':""}${isWorst&&!isBest?' <span class="badge" style="background:#fdecea;color:#c62828;font-size:10px">⚠最弱</span>':""}</span>
      <span><b>${v}</b> <span style="color:var(--mut);font-size:11px">/ 班均 ${avg} <span class="${diff>=0?'tag-up':'tag-down'}">(${diff>0?'+':''}${diff})</span></span></span></div>
      <div class="bar" style="height:12px;position:relative"><i style="width:${pct}%;background:${weak?'linear-gradient(90deg,#ff8a65,#e53935)':'linear-gradient(90deg,var(--c1),var(--c2))'}"></i>
      <span style="position:absolute;top:-3px;left:${apct}%;width:2px;height:18px;background:#334155"></span></div></div>`;
  });
  h+=`</div>`;
  h+=`<div class="card"><h3>${prevExam()||"首场"} → ${CUR_EXAM} 环比</h3>
    <table><tr><th></th><th>总分</th><th>班名</th></tr>
    <tr><td style="color:var(--mut)">${prevExam()||CUR_EXAM}</td><td>${q&&q.z!=null?q.z:"—"}</td><td>${q&&q.r!=null?q.r:"—"}</td></tr>
    <tr><td style="color:var(--mut)">${CUR_EXAM}</td><td><b>${s.z}</b></td><td><b>${s.r}</b></td></tr></table>
    ${s.p!=null?`<p style="font-size:13px;margin-top:8px">班内名次${s.p>0?`进步 <b class="tag-up">${s.p} 名</b> 👏`:s.p<0?`退步 <b class="tag-down">${-s.p} 名</b>`:"持平"}</p>`:""}</div>`;
  h+=subjDetailTable(s,dg.best,dg.worst);
  const subs=SUBJ_SCORED.filter(x=>s.s[x]!=null&&FULL[x]);
  if(subs.length){
    const stuR=subs.map(x=>+(s.s[x]/FULL[x]*100).toFixed(1));
    const claR=subs.map(x=>+(EX().stats.subAvg[x]/FULL[x]*100).toFixed(1));
    h+=`<div class="panel"><div class="panel-h"><span>${s.n} · 学科得分率雷达</span><span class="panel-tag">得分率 %</span></div>
      <canvas id="${PFX}cvPR" class="chart" height="230" style="width:100%;height:230px"></canvas>${chartLegend([{name:s.n,color:"#ea580c"},{name:"班级均分",color:"#1d4ed8"}])}</div>`;
    chartDraw(PFX+"cvPR",{labels:subs,max:100,series:[{name:s.n,color:"#ea580c",fill:"rgba(234,88,12,.16)",data:stuR},{name:"班级均分",color:"#1d4ed8",fill:"rgba(29,78,216,.12)",data:claR}]},drawRadar);
    const psubs=SUBJ_SCORED.filter(x=>examStuSubjRank(s.n,x).some(v=>v!=null));
    if(psubs.length){
      h+=trendGrid(`${s.n} · 各科班内排名走势`, psubs.map(x=>({name:x,color:SCOL[x],data:examStuSubjRank(s.n,x)})), {id:PFX+"cvStuTrend",tag:`班内名次 · ${EXAMS().length}场`,cols:1,cellH:118,invertY:true,unit:"名",tags:psubs.map(x=>examStuSubjRank(s.n,x)),note:"线越高=名次越前（进步↑）；点旁数字=该科当次<b>班内名次</b>"});
    }
  }
  if(!PARENT)h+=localArchiveCard(s.n);
  return h;
}

/* ---------- 培优补差（分学科记录：全局选科 + 分学科留痕/统计/流水） ---------- */
/* 学科列表跟随班级（16班物化地 / 8班物化生）；旧 log 无 sub → 「综合」 */
const PY_SUBS=SUBJ_SCORED.concat(["综合"]);
let PY_SUB=LS("g16_py_sub","综合");   if(!PY_SUBS.includes(PY_SUB))PY_SUB="综合";
let PY_FILTER=LS("g16_py_filter","all"); if(PY_FILTER!=="all"&&!PY_SUBS.includes(PY_FILTER))PY_FILTER="all";
let PY_FLOW_ALL=false;
let PY_ONLY_WEAK=LS("g16_py_weak_only",true)!==false;  /* 选具体学科时只看该科薄弱学生 */
const pySubColor=s=>s==="综合"?"#64748b":(SCOL[s]||"#475569");
const pySubShort=s=>s==="综合"?"综":s[0];
const pySubOf=e=>e.sub||"综合";
function pySetSub(s){
  PY_SUB=s;LSset("g16_py_sub",s);
  PY_FILTER=(s==="综合"?"all":s);LSset("g16_py_filter",PY_FILTER);  /* 统计/流水同步到该科 */
  refresh();toast(`📚 当前记录学科：${s}`);
}
function pySetFilter(s){PY_FILTER=s;LSset("g16_py_filter",s);refresh();}
function pyToggleWeak(){PY_ONLY_WEAK=!PY_ONLY_WEAK;LSset("g16_py_weak_only",PY_ONLY_WEAK);refresh();toast(PY_ONLY_WEAK?"🎯 只看该科薄弱学生":"👥 显示全部学生");}
/* 当前学科下的需辅导名单 = 成绩差(班内后1/4) ∪ 偏科(名次落后本人其他科)，两类都按班内排名 */
function pyWeakSet(){
  if(PY_SUB==="综合")return new Set();
  const s=new Set(((EX().subWeak||{})[PY_SUB])||[]);          /* 成绩差 */
  (EX().students||[]).forEach(x=>{if((x.wx||[]).includes(PY_SUB))s.add(x.n);});  /* 偏科也纳入 */
  return s;
}
function pyIsWeak(x,S){return S.has(x.n)||(x.w||[]).includes(PY_SUB)||(x.wx||[]).includes(PY_SUB);}
function pyFlowAll(v){PY_FLOW_ALL=v;refresh();}
/* 按学科汇总全部学生留痕；stu 为 Set，便于算「涉及人数」 */
function pySummary(P){
  const r={};PY_SUBS.forEach(s=>r[s]={peiyou:0,bucha:0,tot:0,stu:new Set()});
  Object.entries(P||{}).forEach(([n,o])=>(o.log||[]).forEach(e=>{
    const k=pySubOf(e),d=r[k]||(r[k]={peiyou:0,bucha:0,tot:0,stu:new Set()});
    if(e.type==="peiyou"||e.type==="bucha")d[e.type]++;
    d.tot++;d.stu.add(n);
  }));
  return r;
}
/* 全部流水（新→旧），保留原数组下标以便撤销单条 */
function pyFlow(P){
  const a=[];Object.entries(P||{}).forEach(([n,o])=>(o.log||[]).forEach((e,i)=>a.push({n,i,t:e.t||"",type:e.type,sub:pySubOf(e)})));
  return a.reverse();
}
/* 某学生在筛选学科下的次数；all 时沿用汇总计数（兼容旧数据） */
function pyCountOf(o,f){
  if(f==="all")return {py:o.peiyou||0,bc:o.bucha||0,tot:(o.peiyou||0)+(o.bucha||0)};
  let py=0,bc=0;(o.log||[]).forEach(e=>{if(pySubOf(e)===f){if(e.type==="peiyou")py++;else if(e.type==="bucha")bc++;}});
  return {py,bc,tot:py+bc};
}
function pySubDist(P){
  const m={};(P.log||[]).forEach(e=>{const k=pySubOf(e);m[k]=(m[k]||0)+1;});
  const ks=PY_SUBS.filter(k=>m[k]);
  if(!ks.length)return '<span class="none">尚无分学科记录 · 选上方学科后点「＋」即按科留痕</span>';
  return ks.map(k=>`<span class="py-sd${PY_SUB===k?" on":""}" style="background:${pySubColor(k)}" title="点击切到${k}" onclick="pySetSub('${k}')">${k} ${m[k]}</span>`).join("");
}
function pyCard(x){
  const P=LS("g16_py",{})[x.n]||{peiyou:0,bucha:0,note:"",log:[]};
  const py=P.peiyou||0, bc=P.bucha||0, note=P.note||"", log=P.log||[];
  const focus=PY_SUB!=="综合"?`<b style="color:${pySubColor(PY_SUB)}">🎯 ${PY_SUB}</b> · `:"";
  const rel=(x.w||[]).map(w=>`<span class="${PY_SUB===w?"py-weak-focus":""}" style="${PY_SUB===w?`color:${pySubColor(w)}`:""}" title="成绩差：班内后1/4">${w}</span>`);
  const sk=(x.wx||[]).map(w=>`<span style="border-bottom:1.5px dashed ${pySubColor(w)};color:${pySubColor(w)}" title="偏科：名次明显落后本人其他科">${w}<sup style="font-size:9px">偏</sup></span>`);
  const weakTxt=[...rel,...sk].join("、")||"—";
  const lab=t=>t==="peiyou"?"培优":"补差";
  const ct=(t,v)=>`<div class="py-ct"><span class="lab">${lab(t)}</span><button class="mini" onclick="event.stopPropagation();pyAdd('${x.n}','${t}',-1)" title="−1（撤销${PY_SUB}最后一次）">−</button><b>${v}</b><button class="mini" style="position:relative;border-color:${pySubColor(PY_SUB)}" onclick="event.stopPropagation();pyAdd('${x.n}','${t}',1)" title="＋1（记入${PY_SUB}）">＋<span class="py-addsub" style="background:${pySubColor(PY_SUB)}">${pySubShort(PY_SUB)}</span></button></div>`;
  const logTxt=log.length?log.slice().reverse().slice(0,4).map(e=>{const k=pySubOf(e);return `<span class="lg sub" style="background:${pySubColor(k)}">${(e.t||"").slice(5)} ${pySubShort(k)}·${lab(e.type)}</span>`;}).join("")+(log.length>4?`<span class="lg">…共${log.length}次</span>`:""):'<span style="color:#b6c0cf">暂无记录，点"＋"即记一次</span>';
  return `<div class="py-card">
    <div class="py-h">
      <div class="py-name" onclick="jumpStu('${x.n}')">${x.n}${tgtStar(x.n)} ${weakIco(x.w,x.wx)}</div>
      <div class="py-st" style="background:${eC(x.e)}">${EDGE[x.e]}</div>
    </div>
    <div class="py-weak">${focus}薄弱科：${weakTxt}</div>
    <div class="py-counts">${ct("peiyou",py)}${ct("bucha",bc)}</div>
    <div class="py-dists">📚 ${pySubDist(P)}</div>
    <input class="sel py-note" placeholder="📌 备注（如：本周重点抓数学，已约家长）" value="${esc(note)}" onchange="pyNote('${x.n}',this.value)">
    <div class="py-log">📒 记录：${logTxt}</div>
  </div>`;
}
function pyAdd(name,type,delta){
  const P=LS("g16_py",{}); if(!P[name])P[name]={peiyou:0,bucha:0,note:"",log:[]};
  const o=P[name]; o[type]=Math.max(0,(o[type]||0)+delta); o.log=o.log||[];
  if(delta>0)o.log.push({t:todayStr(),type,sub:PY_SUB});
  else if(delta<0){
    let idx=-1;
    for(let i=o.log.length-1;i>=0;i--){if(o.log[i].type===type&&pySubOf(o.log[i])===PY_SUB){idx=i;break;}}
    if(idx<0){for(let i=o.log.length-1;i>=0;i--){if(o.log[i].type===type){idx=i;break;}}}
    if(idx>=0)o.log.splice(idx,1);
  }
  LSset("g16_py",P); refresh();
}
function pyDel(name,idx){
  const P=LS("g16_py",{}),o=P[name]; if(!o||!o.log||!o.log[idx])return;
  const e=o.log[idx]; if(e.type==="peiyou"||e.type==="bucha")o[e.type]=Math.max(0,(o[e.type]||0)-1);
  o.log.splice(idx,1);LSset("g16_py",P);refresh();toast("已撤销该条辅导记录");
}
function pyNote(name,v){const P=LS("g16_py",{});if(!P[name])P[name]={peiyou:0,bucha:0,note:"",log:[]};P[name].note=v;LSset("g16_py",P);toast("📌 备注已保存");}
function vPeiyou(){
  const all=stu();
  const pyl=all.filter(x=>x.e==="y"||x.e==="u").sort((a,b)=>(a.r||99)-(b.r||99));
  const fo=all.filter(x=>(x.w||[]).length>=2).sort((a,b)=>(a.r||99)-(b.r||99));
  const cd=all.filter(x=>x.e==="d").sort((a,b)=>(a.r||99)-(b.r||99));
  const P=LS("g16_py",{}), SUM=pySummary(P), FLOW=pyFlow(P);
  let totPy=0,totBc=0,totLog=0;
  Object.values(P).forEach(o=>{totPy+=(o.peiyou||0);totBc+=(o.bucha||0);totLog+=((o.log||[]).length);});
  const f=PY_FILTER, fTxt=f==="all"?"全部学科":f;
  /* 选具体学科时，名单=该科成绩差∪偏科（都按班内排名），并跨组去重；
     偏科学生可能是中等生(不在培优/重点/临界任一旧分组)，需主动补进补差组 */
  const isSub=PY_SUB!=="综合", S=pyWeakSet(), weakOnly=isSub&&PY_ONLY_WEAK;
  const vis=L=>weakOnly?L.filter(x=>pyIsWeak(x,S)):L;
  const seen=new Set(), uniq=L=>L.filter(x=>{if(seen.has(x.n))return false;seen.add(x.n);return true;});
  let G1=uniq(vis(pyl)), G2=uniq(vis(fo)), G3=uniq(vis(cd));
  const inGroups=new Set([...G1,...G2,...G3].map(x=>x.n));
  const skewExtra=weakOnly?all.filter(x=>(x.wx||[]).includes(PY_SUB)&&!inGroups.has(x.n)):[];
  G2=uniq([...G2,...skewExtra]);   /* 该科偏科但原不在名单的中等生，纳入补差 */
  const allCardN=new Set([...pyl,...fo,...cd,...skewExtra].map(x=>x.n)).size, shownN=G1.length+G2.length+G3.length;
  const relN=isSub?(EX().subWeak[PY_SUB]||[]).length:0, skewN=isSub?all.filter(x=>(x.wx||[]).includes(PY_SUB)).length:0;
  let filterLine=!isSub
    ? `<span>当前「综合」：显示全部 <b>${allCardN}</b> 人。选上方任一学科，即只看该科成绩差/偏科学生。</span>`
    : (weakOnly
      ? `<span>🎯 <b style="color:${pySubColor(PY_SUB)}">${PY_SUB}</b>：该科需辅导 <b>${shownN}</b> 人（成绩差 ${relN} · 偏科 ${skewN}，已按人去重）</span><span class="chip" onclick="pyToggleWeak()">👥 显示全部</span>`
      : `<span>🎯 <b style="color:${pySubColor(PY_SUB)}">${PY_SUB}</b>：显示全部 <b>${allCardN}</b> 人（未过滤）</span><span class="chip" onclick="pyToggleWeak()">🎯 只看本科薄弱</span>`);
  let h=`<div class="grid3">
    ${kpi(pyl.length,"培优名单")}
    ${kpi(fo.length,"补差·重点")}
    ${kpi(cd.length,"补差·临界")}
  </div>`;
  h+=`<div class="card"><h3>📚 分学科记录</h3>    <div class="note" style="margin-bottom:8px">先选「本次辅导学科」，名单自动收敛为<b>该科需辅导学生</b>＝<b>成绩差</b>（班内后1/4）∪ <b>偏科</b>（该科名次明显落后本人其他科），两类都按班内排名；中等生偏科也会纳入。点「＋」按该科留痕，统计与流水同步切到该科。旧记录归入「综合」不丢，「−」优先撤销该科最后一次。</div>
    <div class="py-subbar py-subbar-pick"><span style="font-size:12px;font-weight:800">记录学科：</span>
      ${PY_SUBS.map(k=>`<span class="py-sub-chip${PY_SUB===k?" on":""}" style="${PY_SUB===k?`background:${pySubColor(k)}`:`border-color:${pySubColor(k)};color:${pySubColor(k)}`}" onclick="pySetSub('${k}')">${k}</span>`).join("")}
      <span class="py-sub-now">当前：<b style="color:${pySubColor(PY_SUB)}">${PY_SUB}</b> · 「＋」下角标即本次学科</span>
    </div>
    <div class="py-filter-line">${filterLine}</div>
    </div>`;
  [{t:"🌟 培优名单（达本一 / 本一线上10分）",list:G1,raw:pyl.length,note:"重点冲击本一，优生也常有短板，定点拔高。点卡片里的学科徽章可一键切科续记。"},
   {t:"🎯 补差·重点关注（≥2科成绩差 / 该科偏科）",list:G2,raw:fo.length,note:""},
   {t:"⚠ 补差·本一线下10分临界生",list:G3,raw:cd.length,note:""}].forEach(g=>{
    if(!g.list.length)return;
    const tip=weakOnly?`🎯 仅显示「${PY_SUB}」成绩差 / 偏科学生（原 ${g.raw} 人）`:g.note;
    h+=`<div class="card"><h3 class="h3-wrap">${g.t} <span style="white-space:nowrap">· ${g.list.length} 人</span></h3>${tip?`<div class="note" style="margin-bottom:8px">${tip}</div>`:""}${g.list.map(pyCard).join("")}</div>`;
  });
  if(!shownN)h+=`<div class="card"><div class="empty">「${PY_SUB}」暂无薄弱学生，点上方「显示全部」可查看全体。</div></div>`;
  /* 分学科统计 */
  h+=`<div class="card"><h3>📊 分学科统计（共 ${totPy+totBc} 次 · 留痕 ${totLog} 条）</h3>
    <div class="py-subbar py-subbar-filter"><span style="font-size:12px;font-weight:800">筛选：</span>
      <span class="py-sub-chip${f==="all"?" on":""}" style="${f==="all"?"background:var(--c1)":""}" onclick="pySetFilter('all')">全部</span>
      ${PY_SUBS.map(k=>`<span class="py-sub-chip${f===k?" on":""}" style="${f===k?`background:${pySubColor(k)}`:`border-color:${pySubColor(k)};color:${pySubColor(k)}`}" onclick="pySetFilter('${k}')">${k} ${SUM[k].tot}</span>`).join("")}
    </div>
    <div style="overflow-x:auto"><table><tr><th>学科</th><th>培优</th><th>补差</th><th>合计</th><th>涉及人数</th></tr>
    ${PY_SUBS.map(k=>{const d=SUM[k];return `<tr class="rowc" onclick="pySetFilter('${k}')"><td><span class="py-tbl-sub" style="background:${pySubColor(k)}">${k}</span></td><td style="color:#e65100;font-weight:800">${d.peiyou}</td><td style="color:#e65100;font-weight:800">${d.bucha}</td><td style="font-weight:800">${d.tot}</td><td>${d.stu.size}</td></tr>`;}).join("")}
    </table></div>
    <div class="note" style="margin-top:6px">点任一学科行可只看该科记录。学科列表随班级自动切换。</div></div>`;
  /* 按学生汇总（受筛选影响） */
  const rows=Object.keys(P).map(n=>({n,o:P[n],c:pyCountOf(P[n],f)})).filter(x=>x.c.tot>0).sort((a,b)=>b.c.tot-a.c.tot);
  h+=`<div class="card"><h3>📋 辅导次数汇总 · ${fTxt}（${rows.length} 人）</h3>`;
  if(!rows.length) h+=`<div class="empty">该筛选下暂无辅导记录，在上方名单点「＋」即可记一次。</div>`;
  else h+=`<div style="overflow-x:auto"><table><tr><th>姓名</th><th>培优</th><th>补差</th><th>合计</th><th>分学科明细</th></tr>${rows.map(r=>{
    const m={};(r.o.log||[]).forEach(e=>{const k=pySubOf(e);m[k]=(m[k]||0)+1;});
    const dist=PY_SUBS.filter(k=>m[k]).map(k=>`<span class="py-tbl-sub" style="background:${pySubColor(k)};margin:1px 2px 1px 0">${k} ${m[k]}</span>`).join("")||"—";
    return `<tr class="rowc" onclick="jumpStu('${r.n}')"><td><b>${r.n}</b></td><td style="color:#e65100;font-weight:800">${r.c.py}</td><td style="color:#e65100;font-weight:800">${r.c.bc}</td><td style="font-weight:800">${r.c.tot}</td><td>${dist}</td></tr>`;}).join("")}</table></div>`;
  h+=`</div>`;
  /* 辅导流水 */
  const fRows=FLOW.filter(e=>f==="all"||e.sub===f), show=PY_FLOW_ALL?fRows:fRows.slice(0,20);
  h+=`<div class="card"><h3>🕒 辅导流水 · ${fTxt}（共 ${fRows.length} 条）</h3>`;
  if(!fRows.length)h+=`<div class="empty">暂无流水，点上方名单的「＋」即记一次。</div>`;
  else{
    h+=`<div style="overflow-x:auto"><table><tr><th>日期</th><th>姓名</th><th>类型</th><th>学科</th><th>操作</th></tr>${show.map(e=>`<tr><td>${esc(e.t.slice(5))}</td><td><b>${e.n}</b></td><td>${e.type==="peiyou"?"培优":"补差"}</td><td><span class="py-tbl-sub" style="background:${pySubColor(e.sub)}">${e.sub}</span></td><td><button class="mini" title="撤销该条" onclick="pyDel('${e.n}',${e.i})">✕</button></td></tr>`).join("")}</table></div>`;
    if(fRows.length>20)h+=`<div class="chip" style="margin-top:8px;background:#f1f5f9" onclick="pyFlowAll(${!PY_FLOW_ALL})">${PY_FLOW_ALL?"收起":"展开全部 "+fRows.length+" 条"}</div>`;
    h+=`<div class="note" style="margin-top:6px">导出 Excel 的「辅导流水」工作表包含全部明细（含备注）。</div>`;
  }
  h+=`</div>`;
  return h;
}

/* ---------- 弱科补差 ---------- */
let WK="all";
function vWeak(){
  const s=EX().stats;
  const skewList=EX().students.filter(x=>(x.wx||[]).length).sort((a,b)=>(b.wx.length-a.wx.length)||((a.r||999)-(b.r||999)));
  const LEGEND=`<div class="note" style="margin-bottom:8px">两类都按<b>班内排名</b>判定，不看绝对分数：<span class="wb" style="background:var(--c1)">语</span>实心=<b>成绩差</b>（班内后1/4）；<span class="wb wb-skew" style="border-color:var(--c1);color:var(--c1)">数</span>空心=<b>偏科</b>（该科名次明显落后本人其他科约9名以上，即使班内不算垫底）。</div>`;
  let h=`<div class="card"><h3>重点关注（≥2科成绩差）共 ${s.focus.length} 人</h3>${LEGEND}
    <div style="overflow-x:auto"><table><tr><th>姓名</th><th>成绩差 / 偏科</th><th>总分</th><th>班名</th><th>状态</th></tr>`;
  s.focus.map(n=>byN(n)).sort((a,b)=>a.r-b.r).forEach(x=>{
    h+=`<tr class="rowc" onclick="jumpStu('${x.n}')"><td><b>${x.n}</b></td><td>${weakIco(x.w,x.wx)}</td><td>${x.z??"—"}</td><td>${x.r}</td><td>${badge(x.e)}</td></tr>`;
  });
  h+="</table></div></div>";
  h+=`<div class="card"><h3>偏科学生（单科名次拖自己后腿）共 ${skewList.length} 人</h3>
    <div style="overflow-x:auto"><table><tr><th>姓名</th><th>偏科科</th><th>成绩差科</th><th>总分</th><th>班名</th></tr>`;
  skewList.forEach(x=>{
    h+=`<tr class="rowc" onclick="jumpStu('${x.n}')"><td><b>${x.n}</b></td><td>${weakIco(null,x.wx)}</td><td>${weakIco(x.w)}</td><td>${x.z??"—"}</td><td>${x.r}</td></tr>`;
  });
  h+="</table></div></div>";
  h+=`<div class="card"><h3>分学科名单（成绩差 / 偏科）</h3><div style="margin-bottom:10px">
    <span class="chip" style="background:${WK==="all"?"var(--c1)":"#fff"};color:${WK==="all"?"#fff":"var(--ink)"};border:1.5px solid #e2e8f0" onclick="WK='all';go('wk')">全部</span>
    ${SUBJ_SCORED.map(sub=>`<span class="chip" style="background:${WK===sub?SCOL[sub]:"#fff"};color:${WK===sub?"#fff":"var(--ink)"};border:1.5px solid #e2e8f0" onclick="WK='${sub}';go('wk')">${sub}</span>`).join("")}</div>`;
  const list=WK==="all"?SUBJ_SCORED:[WK];
  list.forEach(sub=>{
    const rel=EX().subWeak[sub]||[];
    const sk=EX().students.filter(x=>(x.wx||[]).includes(sub)).sort((a,b)=>(a.r||999)-(b.r||999)).map(x=>x.n);
    if(!rel.length&&!sk.length)return;
    h+=`<div style="margin:10px 0"><b style="color:${SCOL[sub]};font-size:14px">${sub}</b>`;
    if(rel.length)h+=`<div style="margin-top:4px"><span style="font-size:11px;color:#64748b">成绩差 ${rel.length}人：</span>`+
      rel.map(n=>`<span class="chip" style="background:#fff;border-color:${SCOL[sub]}55" onclick="jumpStu('${n}')">${n}</span>`).join("")+"</div>";
    if(sk.length)h+=`<div style="margin-top:4px"><span style="font-size:11px;color:#64748b">偏科 ${sk.length}人：</span>`+
      sk.map(n=>`<span class="chip" style="background:#fff;border-color:${SCOL[sub]};border-style:dashed" onclick="jumpStu('${n}')">${n}</span>`).join("")+"</div>";
    h+="</div>";
  });
  return h+"</div>";
}

/* ---------- 座位表（横排，走道三列三列之间） ---------- */
function seatCell(n){
  if(n==="空座")return `<div class="seat empty-s">空</div>`;
  const s=byN(n);
  if(!s)return `<div class="seat empty-s">${n}<br>无数据</div>`;
  const focus=(s.w||[]).length>=2;
  const wkW=(s.w||[]).map(x=>x[0]).join(" "), wkS=!PARENT?(s.wx||[]).map(x=>`<span style="color:#7c3aed">${x[0]}ᵖ</span>`).join(" "):"";
  return `<div class="seat${focus?" focus":""}" style="background:${eC(s.e)}" onclick="jumpStu('${s.n}')">
    <div class="nm">${s.n}</div><div class="wk">${wkW}${wkW&&wkS?" ":""}${wkS}</div>${focus?'<div class="dot"></div>':""}</div>`;
}
/* ---------- 座位：AI 智能排座 + 手动调整 + 导出PDF ---------- */
/* 一次性迁移(2026-12-12)：彻底移除转学生「严格」。旧本机备份/云端座位第7排可能仍留此名，
   在读本机、云端拉取、历史恢复三个入口统一清洗成空座，避免老师手动清缓存。 */
function scrubSeatStrict(st){
  if(!st||!st.rows) return st;
  st.rows.forEach(r=>{ for(let i=1;i<r.length;i++){ if(r[i]==="严格") r[i]="空座"; } });
  if(st.gender) delete st.gender["严格"];
  return st;
}
function seatData(){ return SEAT_WORK || DATA.seat; }
function loadSeatFromLS(){ const s=LS(_seatKey,null); if(s&&s.rows&&s.front){ scrubSeatStrict(s); SEAT_WORK=s; } }
function saveSeatToLS(){ if(SEAT_WORK) LSset(_seatKey, SEAT_WORK); }
function cloneSeat(st){ return scrubSeatStrict({rows:st.rows.map(r=>r.slice()), front:st.front.slice(), gender:(st.gender?Object.assign({},st.gender):{})}); }
function seatStudents(st){
  const names=[];
  st.rows.forEach(r=>r.slice(1).forEach(n=>{ if(n&&n!=="空座") names.push(n); }));
  st.front.forEach(n=>{ if(n&&n!=="空座") names.push(n); });
  return names;
}
/* ============================================================
   AI 智能排座 v3 —— 确定性多约束模拟退火
   可量化 / 可复现 / 七维硬分区 / 评分卡可对比
   ============================================================ */
const SEAT_W={强弱:3,同性同桌:2.5,女前男后:2.5,住宿分散:2,薄弱互补:2,重点靠前:2.5,硬分区:2.5};
const SEAT_WSUM=Object.values(SEAT_W).reduce((a,b)=>a+b,0);
function _seatRnd(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function seatSolve(base,opts){
  opts=opts||{};
  const genderOf=opts.genderOf||genderOf;
  const BZ=new Set(opts.boarders||[]), CRIT=new Set(opts.crit||[]);
  const byName={}; (opts.students||[]).forEach(s=>byName[s.n]=s);
  const ROWS=base.rows.length, COLS=9;
  /* 槽位：讲台前 f0,f1 → ri=0..6 逐列 */
  const slots=[],idx={};
  base.front.forEach((n,fi)=>{idx["f"+fi]=slots.length;slots.push({k:"f"+fi,t:"f",ri:-1,ci:fi,n});});
  base.rows.forEach((r,ri)=>{for(let ci=1;ci<=COLS;ci++){const n=r[ci]!=null?r[ci]:"空座";idx[ri+"-"+ci]=slots.length;slots.push({k:ri+"-"+ci,t:"r",ri,ci,n});}});
  const assign0=slots.map(s=>s.n);
  /* 学生信息（无成绩者 hasScore=false，仍参与性别/住宿约束） */
  const cache={};
  const info=n=>{
    if(!n||n==="空座")return null;
    if(Object.prototype.hasOwnProperty.call(cache,n))return cache[n];
    const s=byName[n]||{}, z=(s.z!=null&&!isNaN(s.z))?+s.z:null, w=s.w||[];
    const wAll=[...new Set([...w,...(s.wx||[])])];  /* 薄弱互补=成绩差∪偏科（全按班内排名）；focus 重点仍只看成绩差 */
    return (cache[n]={z,hasScore:z!=null,w,wAll,focus:w.length>=2||CRIT.has(n),g:genderOf(n),bz:BZ.has(n)});
  };
  /* 同桌对：每排 (1,2)(2,3)(4,5)(5,6)(7,8)(8,9)，前排隔讲台不算 */
  const pairs=[];
  for(let ri=0;ri<ROWS;ri++)for(const ci of [1,2,4,5,7,8])pairs.push([idx[ri+"-"+ci],idx[ri+"-"+(ci+1)]]);
  /* 住宿块：每排3个三人块 */
  const blocks=[];
  for(let ri=0;ri<ROWS;ri++)for(const g of [[1,2,3],[4,5,6],[7,8,9]])blocks.push(g.map(ci=>idx[ri+"-"+ci]));
  const rowSlots=[];
  for(let ri=0;ri<ROWS;ri++){const a=[];for(let ci=1;ci<=COLS;ci++)a.push(idx[ri+"-"+ci]);rowSlots.push(a);}
  /* 离讲台距离：前排0；第1排最近→0，第7排最远→1 */
  const dist=slots.map(s=>s.t==="f"?0:(ROWS-1-s.ri)/(ROWS-1));
  const allDistMean=dist.reduce((a,b)=>a+b,0)/dist.length;
  /* ===== 硬分区构造 v4：三人块为单元，近→远依次 女生区 / 未知缓冲 / 男生区 =====
     关键不变量：同一个三人块内绝不出现「已知男 + 已知女」，故异性同桌恒为0；
     女生占最前段、男生占最后段，女前男后梯度由结构保证；退火只在同区换位，不变量不破。 */
  const units=[];
  base.front.forEach((n,fi)=>units.push([idx["f"+fi]]));
  for(let ri=ROWS-1;ri>=0;ri--)for(const g of [[1,2,3],[4,5,6],[7,8,9]])units.push(g.map(ci=>idx[ri+"-"+ci]));
  const linear=[]; units.forEach(u=>u.forEach(si=>linear.push(si)));   /* 近→远线性槽位 */
  const order=new Array(slots.length); linear.forEach((si,i)=>order[si]=i);  /* 精确位次(0=最近) */
  const _r0=_seatRnd(opts.seed||20261121);
  const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=(_r0()*(i+1))|0;const t=a[i];a[i]=a[j];a[j]=t;}return a;};
  const gF=[],gM=[],gU=[];
  assign0.forEach(n=>{if(!n||n==="空座")return;const g=info(n).g;if(g==="f")gF.push(n);else if(g==="m")gM.push(n);else gU.push(n);});
  shuf(gF);shuf(gM);shuf(gU);
  const seedArr=new Array(slots.length).fill("空座");
  let _fi=0,_bi=linear.length-1;
  gF.forEach(n=>{seedArr[linear[_fi++]]=n;});        /* 女生从讲台侧起填 */
  gM.forEach(n=>{seedArr[linear[_bi--]]=n;});        /* 男生从最远侧起填 */
  for(let i=_fi;i<=_bi;i++)seedArr[linear[i]]=gU.shift()||"空座";  /* 中间缓冲 */
  const zone=new Array(slots.length);
  linear.forEach((si,i)=>{zone[si]=i<_fi?0:(i>_bi?2:1);});   /* 0女 1缓冲 2男 */
  const z0=[],z1=[],z2=[];
  linear.forEach(si=>{if(zone[si]===0)z0.push(si);else if(zone[si]===1)z1.push(si);else z2.push(si);});
  function evaluate(arr){
    const inf=arr.map(info);
    /* A 强弱同桌：分差落在[15,45]理想区得0，越偏离罚越多 */
    let a=0,na=0,ideal=0;
    for(const [i,j] of pairs){const p=inf[i],q=inf[j];if(!p||!q||!p.hasScore||!q.hasScore)continue;
      const gap=Math.abs(p.z-q.z), dev=gap<15?15-gap:(gap>45?gap-45:0);a+=Math.min(1,dev/40);if(dev===0)ideal++;na++;}
    a=na?a/na:0;
    /* B 同性同桌：双方已知，同性达标、异性罚；未知对单列不惩罚 */
    let same=0,diffN=0,unk=0;
    for(const [i,j] of pairs){const p=inf[i],q=inf[j];if(!p||!q)continue;
      if(p.g==="?"||q.g==="?"){unk++;continue;}if(p.g===q.g)same++;else diffN++;}
    const b=(same+diffN)?diffN/(same+diffN):0;   /* 异性占比=代价，越低越好 */
    /* C 女前男后：女生平均离讲台距离应显著小于男生（梯度≥0.15理想） */
    let fD=0,fN=0,mD=0,mN=0;
    for(let si=0;si<slots.length;si++){const p=inf[si];if(!p)continue;
      if(p.g==="f"){fD+=dist[si];fN++;}else if(p.g==="m"){mD+=dist[si];mN++;}}
    const femMean=fN?fD/fN:allDistMean, maleMean=mN?mD/mN:allDistMean;
    const c=Math.max(0,(0.15-(maleMean-femMean))/0.5);
    /* D 住宿分散：三人块住校生>1即罚 */
    let d=0,maxCluster=0;
    for(const bl of blocks){let cnt=0;for(const si of bl){const p=inf[si];if(p&&p.bz)cnt++;}maxCluster=Math.max(maxCluster,cnt);d+=Math.max(0,cnt-1)/2;}
    d=blocks.length?d/blocks.length:0;
    /* E 薄弱互补：同桌弱科交集 */
    let e=0,ne=0,disjoint=0;
    for(const [i,j] of pairs){const p=inf[i],q=inf[j];if(!p||!q)continue;let it=0;for(const sc of p.wAll)if(q.wAll.includes(sc))it++;e+=Math.min(1,it/2);if(it===0)disjoint++;ne++;}
    e=ne?e/ne:0;
    /* F 重点靠前：重点均距优于(全体均值-0.1)得0 */
    let fd=0,nf=0;
    for(let si=0;si<slots.length;si++){const p=inf[si];if(p&&p.focus){fd+=dist[si];nf++;}}
    const focusMean=nf?fd/nf:allDistMean, f=Math.max(0,(focusMean-(allDistMean-0.1))/0.4);
    /* G 硬分区：按近→远精确位次，女生应整体位于男生之前——女最远位次 < 男最近位次 得0 */
    let femLast=-1,maleFirst=1e9;
    for(let si=0;si<slots.length;si++){const p=inf[si];if(!p)continue;
      if(p.g==="f")femLast=Math.max(femLast,order[si]);else if(p.g==="m")maleFirst=Math.min(maleFirst,order[si]);}
    const g=femLast<0||maleFirst>1e8?0:Math.max(0,Math.min(1,(femLast-maleFirst+2)/4));
    const parts={强弱:a,同性同桌:b,女前男后:c,住宿分散:d,薄弱互补:e,重点靠前:f,硬分区:g};
    const total=Object.keys(SEAT_W).reduce((s,k)=>s+SEAT_W[k]*parts[k],0)/SEAT_WSUM;
    return {total,parts,stats:{异性同桌:diffN,同性同桌:same,性别未知桌:unk,理想强弱桌:ideal,有成绩桌:na,弱科无交集桌:disjoint,同桌总桌:ne,住校最大扎堆:maxCluster,重点生:nf,重点均距:+focusMean.toFixed(3),全体均距:+allDistMean.toFixed(3),女生均距:+femMean.toFixed(3),男生均距:+maleMean.toFixed(3),女前男后梯度:+(maleMean-femMean).toFixed(3),女生最后位:femLast,男生首位:maleFirst}};
  }
  /* 硬分区起步 + 多重启模拟退火：固定种子序列 → 完全可复现
     只在同一区内交换（女区↔女区 / 男区↔男区 / 缓冲↔缓冲），三人块内的性别不变量与前后分区永不破坏。 */
  const N=opts.iter||9000, restarts=opts.restarts||4;
  const zones=[z0,z1,z2].filter(z=>z.length>1);
  let best=null,bestCost=Infinity;
  for(let rs=0;rs<restarts;rs++){
    const rnd=_seatRnd((opts.seed||20261121)+rs*7919);
    let cur=seedArr.slice(),cc=evaluate(cur).total;
    for(let step=0;step<N;step++){
      const z=zones[(rnd()*zones.length)|0];
      let i,j;do{i=z[(rnd()*z.length)|0];j=z[(rnd()*z.length)|0];}while(i===j);
      const t=cur[i];cur[i]=cur[j];cur[j]=t;
      const nc=evaluate(cur).total, T=1.2*Math.pow(0.0003,step/N);
      if(nc<cc||rnd()<Math.exp(-(nc-cc)/T))cc=nc;
      else{const u=cur[i];cur[i]=cur[j];cur[j]=u;}
    }
    const cost=evaluate(cur);
    if(cost.total<bestCost){bestCost=cost.total;best=cur.slice();}
  }
  return {slots,assign:best,quality:evaluate(best),raw:evaluate(assign0),hardOK:true};
}
/* 评分卡：把七维改善可视化，让用户看到排座的量化依据 */
function seatQualityCard(R){
  const q=R.quality.parts, raw=R.raw.parts;
  const imp=Math.round((1-R.quality.total/R.raw.total)*100);
  const dims=[["强弱同桌","强弱"],["同性同桌","同性同桌"],["女前男后","女前男后"],["硬分区","硬分区"],["住宿分散","住宿分散"],["薄弱互补","薄弱互补"],["重点靠前","重点靠前"]];
  const pct=x=>Math.round((1-x)*100);  /* 代价→达标率 */
  let rows=dims.map(([label,k])=>{
    const v=pct(q[k]), o=pct(raw[k]), up=v-o;
    const col=v>=90?"#2e7d32":(v>=70?"#b45309":"#c62828");
    return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #eef1f6">
      <span style="width:72px;font-size:12px;color:#475569">${label}</span>
      <div style="flex:1;background:#eef2f7;border-radius:99px;height:12px;overflow:hidden"><i style="display:block;height:100%;width:${v}%;background:${col};border-radius:99px"></i></div>
      <b style="width:34px;text-align:right;color:${col};font-size:12px">${v}%</b>
      <span style="width:44px;text-align:right;font-size:11px;color:${up>0?'#2e7d32':'#94a3b8'}">${up>0?'+'+up:(up<0?up:'—')}</span></div>`;
  }).join("");
  const st=R.quality.stats;
  return `<div class="qcard"><div class="qhead"><b>🤖 AI 排座 · 七维达标</b><span class="qclose" onclick="this.closest('.qcard').remove()">✕</span></div>
    <div class="qscore">综合达标 <b>${pct(R.quality.total)}%</b> <span>（原 ${pct(R.raw.total)}% · 提升 ${imp} 分）</span></div>
    ${rows}
    <div class="qstats">硬分区 <b>${st.女生最后位} &lt; ${st.男生首位}</b>（女最后位次 &lt; 男首位次=女生整段在前）· 同性同桌 <b>${st.同性同桌}</b>对 · 异性 <b>${st.异性同桌}</b>对 · 女前男后梯度 <b>${st.女前男后梯度}</b>（女均距 ${st.女生均距} / 男 ${st.男生均距}，越大越靠前）· 理想强弱 <b>${st.理想强弱桌}</b>/${st.有成绩桌}桌 · 弱科互补 <b>${st.弱科无交集桌}</b>/${st.同桌总桌}桌 · 住校扎堆 <b>${st.住校最大扎堆}</b>人 · 重点均距 <b>${st.重点均距}</b></div>
    ${st.性别未知桌?`<div class="qwarn">⚠️ ${st.性别未知桌} 桌含性别未知学生（按姓名推断），编辑模式长按座位可纠正性别后重排更精准。</div>`:""}
    <div class="qfoot">座位已应用 · 可继续手动微调 · 点✕关闭</div></div>`;
}
function aiArrangeSeats(){
  const base=seatData();
  if(!seatStudents(base).length){ toast("无在座学生"); return; }
  const stats=EX().stats;
  const R=seatSolve(base,{
    students:stu(), boarders:(DATA.meta&&DATA.meta.boarders)||[],
    crit:[...(stats.critUp||[]),...(stats.critDown||[])],
    genderOf:genderOf, iter:9000, restarts:4
  });
  /* 槽位坐标 → 写回 rows/front */
  const newRows=base.rows.map(r=>r.slice()), newFront=base.front.slice();
  R.slots.forEach((s,i)=>{const v=R.assign[i];if(s.t==="f")newFront[s.ci]=v;else newRows[s.ri][s.ci]=v;});
  SEAT_WORK={rows:newRows,front:newFront,gender:(SEAT_WORK&&SEAT_WORK.gender)?Object.assign({},SEAT_WORK.gender):{}};
  saveSeatToLS(); SEAT_MODE="view"; SEAT_SEL=null; refresh();
  /* 评分卡浮层 */
  let mask=document.getElementById("seatQMask");
  if(!mask){mask=document.createElement("div");mask.id="seatQMask";mask.className="qmask";document.body.appendChild(mask);}
  mask.innerHTML=`<div class="qwrap"><div class="qinner">${seatQualityCard(R)}<div style="text-align:center;margin-top:10px"><button class="qbtn" onclick="document.getElementById('seatQMask').remove()">知道了</button></div></div></div>`;
  toast(`🤖 已按七维硬分区重排 · 综合达标 ${Math.round((1-R.quality.total/R.raw.total)*100)}%`);
}
/* 读取/写入某座位坐标（pos 形如 r{行}c{列} 或 f{前排序号}）上的姓名 */
function seatNameAt(pos){
  const work=SEAT_WORK||seatData();
  if(pos[0]==="f") return work.front[+pos.slice(1)];
  const i=pos.indexOf("c"); return work.rows[+pos.slice(1,i)][+pos.slice(i+1)];
}
function seatSetAt(pos,v){
  const work=SEAT_WORK||cloneSeat(seatData()); SEAT_WORK=work;
  if(pos[0]==="f") work.front[+pos.slice(1)]=v;
  else { const i=pos.indexOf("c"); work.rows[+pos.slice(1,i)][+pos.slice(i+1)]=v; }
}
function seatTap(pos){
  if(SEAT_SEL===null){ SEAT_SEL=pos; toast("已选 "+seatNameAt(pos)+" · 再点一个座位交换（可含空座位）"); refresh(); return; }
  if(SEAT_SEL===pos){ SEAT_SEL=null; refresh(); return; }
  const a=SEAT_SEL; SEAT_SEL=null;
  seatSwapDOM(a, pos);               /* 就地交换 DOM，不整页重渲染 → 电脑端手动调整无抖动 */
  toast("已交换 "+seatNameAt(a)+" ↔ "+seatNameAt(pos));
}
function seatToggleEdit(){ SEAT_MODE = SEAT_MODE==="edit"?"view":"edit"; SEAT_SEL=null; refresh(); }
function _pdfBusy(on){
  let b=document.getElementById('pdfBusy');
  if(on){ if(!b){ b=document.createElement('div'); b.id='pdfBusy'; b.textContent='⏳ 正在生成，请稍候…'; b.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;background:rgba(15,23,42,.92);color:#fff;padding:14px 22px;border-radius:10px;font-size:15px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-family:system-ui,sans-serif'; document.body.appendChild(b);} }
  else if(b){ b.remove(); }
}
/* 把某个 DOM 节点（可选先克隆）连同标题截图成 canvas。标题以 HTML 文字渲染进图片，
   彻底规避 jsPDF 默认字体不支持中文导致标题乱码的问题。 */
async function _shotClone(node, opts){
  opts=opts||{};
  const pad=opts.pad!=null?opts.pad:16;            /* 左右内边距 */
  const padY=opts.padY!=null?opts.padY:14;         /* 上下内边距 */
  const w=opts.width||1180;                        /* 目标内容宽度下限（不含左右内边距） */
  const wrap=document.createElement('div');
  /* 先用 max-content 让内容（含导出专用样式放大后的表格）自然撑开，再回填精确宽度，
     彻底避免「按原表窄宽测量、按放大后宽渲染」造成的右侧列裁切 */
  wrap.style.cssText=`position:fixed;left:-99999px;top:0;width:max-content;min-width:${w+pad*2}px;background:#fff;padding:${padY}px ${pad}px;box-sizing:border-box;font-family:-apple-system,system-ui,"Microsoft YaHei",sans-serif;color:#1e293b`;
  let head='';
  if(opts.title)head+=`<div style="font-size:22px;font-weight:800;color:#1e293b">${opts.title}</div>`;
  if(opts.sub)head+=`<div style="font-size:13px;color:#64748b;margin-top:4px">${opts.sub}</div>`;
  if(head)head+=`<div style="height:1px;background:#e2e8f0;margin:10px 0 6px"></div>`;
  if(opts.extraCSS)head+=`<style>${opts.extraCSS}</style>`;
  wrap.innerHTML=head;
  wrap.appendChild(opts.clone!==false?node.cloneNode(true):node);
  document.body.appendChild(wrap);
  let realW=w+pad*2;
  try{ realW=Math.max(w+pad*2,Math.ceil(wrap.getBoundingClientRect().width)); wrap.style.width=realW+'px'; }catch(e){}
  let canvas;
  try{ canvas=await html2canvas(wrap,{scale:2,backgroundColor:'#ffffff',logging:false,windowWidth:realW+80,useCORS:true}); }
  finally{ document.body.removeChild(wrap); }
  return canvas;
}
/* 把 canvas 按 A4（纵向/横向）分页写进 PDF 并触发下载。全程图片，无中文矢量文字。 */
function _pdfFromCanvas(canvas, filename, orientation){
  orientation=orientation||'portrait';
  const { jsPDF }=window.jspdf;
  const pdf=new jsPDF({orientation,unit:'pt',format:'a4'});
  const pw=pdf.internal.pageSize.getWidth(), ph=pdf.internal.pageSize.getHeight();
  const m=16;
  const imgW=pw-2*m, imgH=canvas.height*imgW/canvas.width;
  const data=canvas.toDataURL('image/jpeg',0.92);
  pdf.addImage(data,'JPEG',m,m,imgW,imgH);
  let remaining=imgH-(ph-2*m), k=1;
  while(remaining>0){ k++; pdf.addPage(); pdf.addImage(data,'JPEG',m,-(k-1)*(ph-2*m),imgW,imgH); remaining-=(ph-2*m); }
  pdf.save(filename);
}
function _pdfLibsReady(){ return (typeof html2canvas!=='undefined') && !!(window.jspdf&&window.jspdf.jsPDF); }
/* PDF 库惰性加载：jsPDF+html2canvas 独立为 ./pdf-lib.js（约551K，占旧单文件40%传输量），
   首屏零下载；仅在首次导出时按需加载并由 SW 长期缓存，之后离线也可用。
   file:// 本地直接打开时 fetch 受 CORS 限制，自动退回动态 <script src> 加载。 */
let _pdfLibsPromise=null;
function _injectPdfText(src){
  try{ const s=document.createElement("script"); s.textContent=src; (document.head||document.body).appendChild(s); }catch(e){}
  return _pdfLibsReady();
}
async function ensurePdfLibs(){
  if(_pdfLibsReady())return true;
  if(_pdfLibsPromise)return _pdfLibsPromise;
  _pdfLibsPromise=(async()=>{
    try{
      const r=await fetch('./pdf-lib.js',{cache:'force-cache'});
      if(r&&r.ok&&_injectPdfText(await r.text()))return true;
    }catch(e){}
    try{
      await new Promise((res,rej)=>{
        const s=document.createElement('script'); s.src='./pdf-lib.js';
        s.onload=res; s.onerror=rej; (document.head||document.body).appendChild(s);
      });
      if(_pdfLibsReady())return true;
    }catch(e){}
    return false;
  })();
  return _pdfLibsPromise;
}
async function seatExportPDF(){
  const el=document.querySelector('.seat-scroll');
  if(!el){ cfmNotice('未找到座位表，请先打开「座位」页面再导出'); return; }
  if(!await ensurePdfLibs()){ cfmNotice('PDF 组件未加载，请刷新页面后重试（或改用电脑浏览器导出）。'); return; }
  _pdfBusy(true);
  try{
    /* 导出专用副本：给每个座位补「总分 / 班名」，绝不改屏幕 DOM 与云端座位数据 */
    const clone=el.cloneNode(true);
    const zRank=rankMap(CUR_EXAM,'总分');
    clone.querySelectorAll('.seat[data-name]').forEach(cell=>{
      const nm=cell.getAttribute('data-name'), s=byN(nm); if(!s)return;
      const z=(s.z!=null&&!isNaN(s.z))?Math.round(s.z):'—';
      const rk=zRank[nm]!=null?zRank[nm]:'—';
      const tag=document.createElement('div');
      tag.className='pf-score';
      tag.innerHTML=`<b>${z}</b>分 · 班<span>${rk}</span>名`;
      cell.appendChild(tag);
    });
    /* 一张 A4 横向装下且整表铺满页宽：把列宽撑到画布内容宽(表格左右无留白)，座高压回紧凑(控制总高→不分页)。
       不要大标题，只留「考试名称 · 日期」一行；名字 16px、总分/班名小字 9px；3-3-3 主体结构与讲台位置完全不动。 */
    const css=`.seat-scroll{overflow:visible!important;display:block!important;padding:0!important}
      .seat-grid2{width:100%!important;max-width:none!important;grid-template-columns:44px repeat(9,minmax(0,1fr))!important;gap:4px!important}
      .seat-label{min-height:78px!important;font-size:12px!important}
      .seat{min-height:78px!important;padding:5px 2px!important;gap:2px!important}
      .seat .nm{font-size:20px!important;line-height:1.1!important}
      .seat .wk{font-size:9.5px!important;min-height:10px!important;letter-spacing:1px}
      .seat .pf-score{font-size:9px!important;font-weight:700;color:#0f172a;line-height:1.1;margin-top:2px;white-space:nowrap}
      .seat .pf-score b{color:#1d4ed8}
      .seat .pf-score span{color:#b91c1c}
      .seat.empty-s{font-size:12px!important}
      .podium-span{min-height:40px!important;font-size:17px!important}
      .front-seat{min-height:40px!important}
      .blackboard{font-size:13px!important;margin-top:6px!important}
      .legend{font-size:11px!important;margin-top:5px!important}`;
    const canvas=await _shotClone(clone,{width:1020,pad:14,padY:12,clone:false,extraCSS:css,
      sub:((CUR_EXAM||'')+' · '+((DATA&&DATA.meta&&DATA.meta.date)||'').slice(0,10)).trim()});
    _pdfFromCanvas(canvas,(CLS||'班级')+'_座位表.pdf','landscape');
  }catch(e){ cfmNotice('导出失败：'+((e&&e.message)||e)); }
  finally{ _pdfBusy(false); }
}
/* 导出图片预览层：展示大图，手机可长按「存储到照片/图片」直接进图库；也保留「下载到文件」 */
let _imgPreviewURL=null;
function _imgPreviewClose(){
  const m=document.getElementById('imgPreviewMask'); if(m)m.remove();
  if(_imgPreviewURL){ try{URL.revokeObjectURL(_imgPreviewURL);}catch(e){} _imgPreviewURL=null; }
}
async function _imgPreviewShow(blob,filename){
  _imgPreviewClose();
  _imgPreviewURL=URL.createObjectURL(blob);
  const m=document.createElement('div'); m.id='imgPreviewMask';
  m.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;gap:14px';
  const tip=document.createElement('div');
  tip.style.cssText='color:#fff;font-size:15px;font-weight:700;text-align:center;line-height:1.5';
  tip.innerHTML='📷 长按下方图片 → 选「存储到照片/图片」<br><span style="font-weight:400;font-size:12px;opacity:.8">即可保存到手机图库</span>';
  const img=document.createElement('img'); img.id='imgPreviewImg'; img.src=_imgPreviewURL;
  img.style.cssText='max-width:100%;max-height:66vh;max-height:calc(var(--vvh,100dvh)*.66);object-fit:contain;border-radius:8px;background:#fff;-webkit-touch-callout:default;touch-callout:default;user-select:auto;-webkit-user-select:auto';
  img.alt='导出图片（长按可保存）';
  const bar=document.createElement('div'); bar.style.cssText='display:flex;gap:10px;width:100%;max-width:420px';
  const bDl=document.createElement('button'); bDl.textContent='⬇ 下载到文件';
  bDl.style.cssText='flex:1;padding:12px;border:none;border-radius:12px;background:#fff;color:#1e293b;font-size:14px;font-weight:700;cursor:pointer';
  bDl.onclick=()=>{ const a=document.createElement('a'); a.href=_imgPreviewURL; a.download=filename; a.style.display='none'; document.body.appendChild(a); a.click(); a.remove(); pubToast('✅ 已下载到「文件/下载」',true); };
  const bCl=document.createElement('button'); bCl.textContent='关闭';
  bCl.style.cssText='flex:1;padding:12px;border:none;border-radius:12px;background:rgba(255,255,255,.16);color:#fff;font-size:14px;font-weight:700;cursor:pointer';
  bCl.onclick=_imgPreviewClose;
  bar.appendChild(bDl); bar.appendChild(bCl);
  m.appendChild(tip); m.appendChild(img); m.appendChild(bar);
  m.addEventListener('click',e=>{ if(e.target===m)_imgPreviewClose(); });
  document.body.appendChild(m);
}
/* 课程表导出图片（PNG） */
async function ttExportImage(){
  const el=document.querySelector('.tt-grid');
  if(!el){ cfmNotice('未找到课程表，请先打开「课表」页面再导出'); return; }
  if(!await ensurePdfLibs()){ cfmNotice('图片组件未加载，请刷新页面后重试'); return; }
  const today=((DATA&&DATA.meta&&DATA.meta.date)||'').slice(0,10);
  _pdfBusy(true);
  try{
    const w=Math.max(el.scrollWidth,360);   /* 表格真实宽度作为内容宽，右侧不再被裁切 */
    const clone=el.cloneNode(true);
    clone.classList.add('tt-export');
    /* 清除实时交互态：今日高亮/当前节/选中/对调/调课标记，导出干净的静态课表 */
    clone.querySelectorAll('.today,.col-today,.now,.sel,.tws,.tla,.tlb,.hot,.dim').forEach(n=>{
      n.classList.remove('today','col-today','now','sel','tws','tla','tlb','hot','dim');
    });
    /* 给周六/周日列打标，导出图统一浅灰弱化处理（反正都是自习） */
    const headRow=clone.querySelector('tr'), weIdx=[];
    if(headRow) Array.from(headRow.children).forEach((th,i)=>{ if(/周六|周日/.test(th.textContent)) weIdx.push(i); });
    clone.querySelectorAll('tr').forEach(tr=>weIdx.forEach(i=>{const c=tr.children[i];if(c)c.classList.add('ex-we');}));
    /* 导出专用排版：字号/行高放大、表头加底色、周末列灰底、圆角与留白更舒展 */
    const css=`.tt-grid.tt-export{border-spacing:3px;width:max-content}
.tt-grid.tt-export th,.tt-grid.tt-export td{border:0;padding:0}
.tt-grid.tt-export th{background:#e9eef6;color:#334155;font-size:14px;font-weight:800;padding:11px 6px;border-radius:8px;text-align:center}
.tt-grid.tt-export th.today{background:#fee2e2;color:#dc2626}
.tt-grid.tt-export th.ex-we{background:#e2e8f0;color:#94a3b8}
.tt-grid.tt-export .pr{background:#eef2f8;font-size:13px;font-weight:800;min-width:64px;color:#475569;padding:9px 10px;border-radius:8px;vertical-align:middle}
.tt-grid.tt-export .pr small{font-size:11px;color:#94a3b8;margin-top:2px}
.tt-grid.tt-export .tt-cell{width:auto;min-width:68px;min-height:54px;font-size:14px;padding:9px 5px;border-radius:9px;line-height:1.25;outline:none!important;box-shadow:none!important;transform:none!important}
.tt-grid.tt-export .swap-note{box-shadow:none}
.tt-grid.tt-export .tch{font-size:11px;margin-top:4px}
.tt-grid.tt-export .tt-cell.empty{background:#f1f5f9;color:#cbd5e1;font-size:14px;font-weight:700}
.tt-grid.tt-export .ex-we .tt-cell{background:#e2e8f0!important;color:#94a3b8!important}
.tt-grid.tt-export .ex-we .tt-cell .tch{color:#a9b6c6}`;
    const canvas=await _shotClone(clone,{width:w,title:(CLS||'班级')+' · 课程表',sub:'制表日期 '+today,clone:false,pad:20,padY:16,extraCSS:css});
    const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
    if(!blob) throw new Error('图片生成失败');
    await _imgPreviewShow(blob,(CLS||'班级')+'_课程表.png');
  }catch(e){ cfmNotice('导出失败：'+((e&&e.message)||e)); }
  finally{ _pdfBusy(false); }
}
/* 编辑模式：长按座位（>480ms）切换性别，普通点按仍为选座交换 —— 与选座点击彻底分离，杜绝误触 */
let _seatLP=null;
function seatPD(e,pos){
  if(SEAT_MODE!=="edit")return;
  if(_seatLP)clearTimeout(_seatLP.t);
  _seatLP={pos,t:setTimeout(()=>{ if(_seatLP&&_seatLP.pos===pos){_seatLP.flipped=true; const nm=seatNameAt(pos); if(nm&&nm!=="空座") seatFlipGender(nm);} },480), sx:e.clientX, sy:e.clientY, flipped:false, moved:false};
}
function seatPM(e,pos){
  if(!_seatLP||_seatLP.pos!==pos)return;
  if(Math.abs(e.clientX-_seatLP.sx)>8||Math.abs(e.clientY-_seatLP.sy)>8){_seatLP.moved=true;clearTimeout(_seatLP.t);}
}
function seatPU(e,pos){
  if(!_seatLP||_seatLP.pos!==pos)return;
  clearTimeout(_seatLP.t);
  if(SEAT_MODE==="edit"&&!_seatLP.flipped&&!_seatLP.moved) seatTap(pos);
  _seatLP=null;
}
function seatPC(pos){ if(_seatLP&&_seatLP.pos===pos){clearTimeout(_seatLP.t);_seatLP=null;} }
/* 座位单元格：模块级，vSeat 渲染与手动调座就地更新共用，避免整页重渲染造成的抖动 */
function seatGBadge(n){ const g=genderOf(n); const cls=g==="f"?"gf":g==="m"?"gm":"gu";
  const S='stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  let inner;
  if(g==="f") inner=`<svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true"><circle cx="12" cy="8" r="5" ${S}/><line x1="12" y1="13" x2="12" y2="22" ${S}/><line x1="7" y1="17.5" x2="17" y2="17.5" ${S}/></svg>`;
  else if(g==="m") inner=`<svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true"><circle cx="12" cy="8" r="5" ${S}/><line x1="12" y1="13" x2="12" y2="21" ${S}/><path d="M8.5 18 L12 21.5 L15.5 18" ${S}/></svg>`;
  else inner='?';
  const title="性别："+(g==="f"?"女":g==="m"?"男":"未知")+" · 编辑模式长按座位可切换";
  return `<span class="g-badge ${cls}" title="${title}">${inner}</span>`; }
function seatCellHTML(n,pos){
  const isEmpty = !n || n==="空座";
  const nm = isEmpty ? "空座" : n;
  const editMode=SEAT_MODE==="edit";
  const handlers = editMode
    ? `data-pos="${pos}" onpointerdown="seatPD(event,'${pos}')" onpointermove="seatPM(event,'${pos}')" onpointerup="seatPU(event,'${pos}')" onpointercancel="seatPC('${pos}')" oncontextmenu="return false"`
    : (isEmpty ? `data-pos="${pos}"` : `data-pos="${pos}" onclick="jumpStu('${nm}')"`);
  if(isEmpty){
    const sel = editMode && SEAT_SEL===pos ? " sel":"";
    return `<div class="seat empty-s${sel}" ${handlers}>空</div>`;
  }
  const s=byN(nm); if(!s) return `<div class="seat empty-s" ${handlers}>${nm}<br>无数据</div>`;
  const showG = !PARENT && (editMode || SEAT_WORK);
  const bz = SEAT_BZ && BZ().includes(nm);
  const front = seatData().front.indexOf(nm)>=0;
  const focus=(s.w||[]).length>=2;
  const sel = editMode && SEAT_SEL===pos ? " sel":"";
  const cls = `seat${focus?" focus":""}${bz?" bz":""}${sel}${editMode?" edit":""}${front?" front-seat":""}`;
  const wkW=(s.w||[]).map(x=>x[0]).join(" "), wkS=!PARENT?(s.wx||[]).map(x=>`<span style="color:#7c3aed">${x[0]}ᵖ</span>`).join(" "):"";
  return `<div class="${cls}" style="background:${eC(s.e)}" data-name="${nm}" ${handlers}>
    ${showG?seatGBadge(nm):""}${bz?'<span class="bz-tag">住</span>':""}
    <div class="nm" title="${nm}">${nm}</div>
    ${front?"":`<div class="wk">${wkW}${wkW&&wkS?" ":""}${wkS}</div>`}
    ${focus?'<div class="dot"></div>':""}</div>`;
}
/* 手动调座：基于座位坐标就地交换两个 DOM（含空座位），不整页重渲染 → 消除电脑端调整时的轻微抖动 */
function seatSwapDOM(a,b){
  const va=seatNameAt(a), vb=seatNameAt(b);
  seatSetAt(a,vb); seatSetAt(b,va);
  saveSeatToLS();
  const ea=document.querySelector('.seat[data-pos="'+a+'"]');
  const eb=document.querySelector('.seat[data-pos="'+b+'"]');
  if(ea) ea.outerHTML=seatCellHTML(vb,a);
  if(eb) eb.outerHTML=seatCellHTML(va,b);
}
function seatToggleMirror(){ SEAT_MIRROR=!SEAT_MIRROR; try{LSset("g16_seat_mirror",SEAT_MIRROR);}catch(e){} toast(SEAT_MIRROR?"🔄 已切到学生视角（讲台在上·左右镜像）":"已切回教师视角"); refresh(); }

function vSeat(){
  const st=seatData();
  const aisle=i=>(i===4||i===7)?'border-left:4px solid #334155;':'';  /* 9列 → 3-3-3 走道 */
  const editMode = SEAT_MODE==="edit";
  const rowBlock = (r,mirror,ri) => {
    let cells = r.slice(1).map((n,i)=>({n,c:i+1}));        /* c=原始列 1..9 */
    if(mirror) cells = cells.slice().reverse();            /* 左右镜像：列序反转为 9..1 */
    const parts = cells.map((cell,idx)=>{
      const pos = `r${ri}c${cell.c}`;                       /* 座位坐标：始终对应数据真实行列，不受镜像影响 */
      const a = mirror
        ? ((idx+1===4||idx+1===7)?'border-left:4px solid #334155;':'')    /* 镜像后走道随之镜像：3-3-3 对称 */
        : ((cell.c===4||cell.c===7)?'border-left:4px solid #334155;':'');  /* 9列 → 3-3-3 走道（列4、列7 前加竖线） */
      return `<div style="${a}">${cell.n?seatCellHTML(cell.n,pos):seatCellHTML("空座",pos)}</div>`;
    });
    return `<div class="seat-label">${r[0]}</div>`+parts.join("");
  };
  const podiumBlock = mirror => {
    const lbl=`<div class="seat-label" style="background:transparent;border:none"></div>`;
    const f0=seatCellHTML(st.front[0],"f0"), f1=seatCellHTML(st.front[1],"f1");
    return mirror ? `${lbl}${f1}<div class="podium-span">讲 台</div>${f0}` : `${lbl}${f0}<div class="podium-span">讲 台</div>${f1}`;
  };
  let h=`<div class="seat-print-head"><b style="font-size:16px">${CLS} · 座位表</b> &nbsp; <span style="font-size:12px;color:#64748b">${CUR_EXAM} · ${(DATA.meta.date||"").slice(0,10)}</span></div>`;
  if(!PARENT){
    h+=`<div class="seat-toolbar">`;
    h+=`<button class="primary" onclick="aiArrangeSeats()">🤖 AI智能排座</button>`;
    h+=`<button class="${editMode?'on':''}" onclick="seatToggleEdit()">${editMode?'✅ 完成调整':'✏️ 手动调整'}</button>`;
    const _ug=unknownGenders().length;
    h+=`<button id="gBtnSeat" class="${_ug?'ghost':''}" onclick="openGenderModal()">${_ug?`⚥ 补全性别(${_ug})`:'⚥ 性别已全'}</button>`;
    h+=`<button class="${SEAT_MIRROR?'on':''}" onclick="seatToggleMirror()">🔄 学生视角${SEAT_MIRROR?' ✓':''}</button>`;
    h+=`<button onclick="seatExportPDF()">📄 导出PDF</button>`;
    h+=`<button class="ghost" onclick="openHistory('seat')">🕰 历史版本</button>`;
    if(BZ().length) h+=`<button class="${SEAT_BZ?'bzon':''}" onclick="seatBzToggle()">🏠 住校生${SEAT_BZ?' ✓':''}</button>`;
    if(cloudBase()&&localDirty(cloudSeatKey())) h+=`<button class="ghost" onclick="discardLocal('seat')">↩ 撤销调整</button>`;
    if(cloudBase()) h+=`<button class="cloud" onclick="publishSeat()">☁ 发布到云端${localDirty(cloudSeatKey())?' · 待发布':''}</button>`;
    h+=`</div>`;
    if(editMode) h+=`<div class="seat-hint">手动模式：点选一个座位，再点另一个即可交换（可含空座位）${SEAT_SEL?('（已选 '+seatNameAt(SEAT_SEL)+'）'):''}</div>`;
  }
  h+=`<div class="card"><div class="note" style="margin-bottom:6px">${SEAT_MIRROR?'学生视角（上下+左右镜像）':'教师视角'} · 讲台在${SEAT_MIRROR?'上方':'下方'} · 数据：${CUR_EXAM} · 左右滑动查看${editMode?' · 手动调整中：点座位=交换 · 长按座位=切换性别（♀/♂）':''}</div>`;
  const board = `<div class="blackboard">— 黑 板（前）· ${SEAT_MIRROR?'学生朝向（讲台在下方）':'教师站位'} —</div>`;
  if(SEAT_MIRROR) h+=board;
  h+=`<div class="seat-scroll"><div class="seat-grid2">`;
  if(SEAT_MIRROR) h+=podiumBlock(true);
  const _rows = SEAT_MIRROR ? st.rows.slice().reverse() : st.rows;
  _rows.forEach((r)=>{ const ri=st.rows.indexOf(r); h+=rowBlock(r,SEAT_MIRROR,ri); });
  if(!SEAT_MIRROR) h+=podiumBlock(false);
  h+=`</div></div>`;
  if(!SEAT_MIRROR) h+=board;
  h+=`<div class="legend">${Object.keys(EDGE).map(k=>`<span><i style="background:${eC(k)}"></i>${EDGE[k]}</span>`).join("")}<span><i style="background:#fff;border:2px solid var(--red)"></i>红框=重点关注</span><span>小字=薄弱科</span><span class="gleg-inline">${GSVG_F}女生前排</span> / <span class="gleg-inline">${GSVG_M}男生后排</span>${editMode?`（长按座位可改性别）`:''}${SEAT_BZ?`<span><i style="background:#ff6a00;border:2px solid #ff6a00"></i>橙粗框+「住」=住校生(${BZ().length}人)</span>`:""}</div>`;
  return h+"</div>";
}

/* ---------- 学科分析：三大教学诊断模块 ---------- */
/* 1) 学科瓶颈诊断：得分率(掌握度) + 及格率(达标度) + 较上场变化(趋势) 三维。
   注：不用「后1/4人数」——薄弱定义本身即班内后1/4，各科该数恒≈N/4，无区分度(伪指标)。 */
function diagBottleneck(){
  const cur=EX(), stats=cur.stats, subs=(cur.subjects||[]).map(x=>x.n);
  const prevName=prevExam(), prevE=prevName?DATA.exams[prevName]:null;
  const rows=subs.map(s=>{
    const f=FULL[s]||100, avg=stats.subAvg[s]||0;
    const vals=stu().map(x=>x.s?.[s]).filter(v=>v!=null&&isFinite(v));
    const pass=vals.filter(v=>v>=f*0.6).length;                 // 及格：≥60%满分（绝对标准，不随排名浮动）
    const passRate=vals.length?+(pass/vals.length*100).toFixed(0):0;
    const rate=avg>0?+(avg/f*100).toFixed(1):0;
    const pRate=prevE&&prevE.stats.subAvg[s]!=null?+(prevE.stats.subAvg[s]/f*100).toFixed(1):null;
    const delta=(pRate!=null)?+(rate-pRate).toFixed(1):null;    // 较上场得分率变化(百分点)
    // 瓶颈综合分：得分率越低、及格率越低、下滑越多 → 越高（三者等权，各归一到0~100）
    const score=Math.round((100-rate)*0.45+(100-passRate)*0.35+(delta!=null?Math.min(50,Math.max(0,-delta*3)):15)*0.20);
    return {s,rate,pass,passRate,n:vals.length,delta,score};
  }).filter(x=>x.rate>0).sort((a,b)=>b.score-a.score);
  if(!rows.length)return "";
  const worst=rows[0], best=rows.slice().sort((a,b)=>b.rate-a.rate)[0];
  const worsening=rows.filter(x=>x.delta!=null&&x.delta<-3).sort((a,b)=>a.delta-b.delta);
  let h=`<div class="card"><h3>🎯 学科瓶颈诊断</h3>
    <div class="note" style="margin-bottom:10px">三维度综合判定：<b>得分率</b>(掌握度)+<b>及格率</b>(≥60%满分，绝对达标)+<b>较上场变化</b>(趋势)。得分低、及格少、还在下滑的科目优先突破。</div>`;
  rows.forEach((x,i)=>{
    const col=x.passRate<30?"#ef4444":(x.passRate<60?"#f59e0b":"#43a047");
    const dt=x.delta==null?"":`<span style="color:${x.delta<-3?'#dc2626':(x.delta>3?'#16a34a':'#94a3b8')}">${x.delta>0?'▲+':''}${x.delta}pt</span>`;
    h+=`<div style="display:flex;align-items:center;gap:6px;margin:7px 0;font-size:12px">
      <span style="width:34px;font-weight:700;color:${SCOL[x.s]||'#334155'}">${x.s}</span>
      <div style="flex:1;background:#eef2f7;border-radius:99px;height:15px;overflow:hidden">
        <i style="display:block;height:100%;width:${x.passRate}%;background:${col};border-radius:99px"></i></div>
      <b style="width:38px;text-align:right;color:${col}">${x.passRate}%</b>
      <span style="width:56px;text-align:right;color:var(--mut);font-size:11px">得分${x.rate}%</span>
      <span style="width:50px;text-align:right">${dt}</span>
      ${i===0?'<span class="pf-tag" style="background:#fef2f2;color:#b91c1c">瓶颈</span>':''}
    </div>`;
  });
  h+=`<div class="note" style="font-size:11px;color:var(--mut)">条形=及格率 · 得分率=班均/满分 · pt=较上场得分率变化（百分点）</div>`;
  let concl=`<b>结论</b>：${worst.s}得分率 <b style="color:#ef4444">${worst.rate}%</b>、及格率仅 <b style="color:#ef4444">${worst.passRate}%</b>`;
  if(worst.delta!=null&&worst.delta<-3)concl+=`，且较上场下滑 <b style="color:#dc2626">${Math.abs(worst.delta)}pt</b>`;
  concl+=`，是本期最需集中突破的瓶颈科`;
  if(worsening.length)concl+=`。另需警惕持续下滑的 ${worsening.slice(0,2).map(x=>x.s+'('+x.delta+'pt)').join('、')}`;
  concl+=`；${best.s}得分率 ${best.rate}% 为班级相对强项，可作信心支点。`;
  h+=`<div class="note" style="margin-top:9px;padding:9px 11px;background:linear-gradient(135deg,#fff7ed,#fffbf5);border:1px solid #fed7aa;border-radius:10px">💡 ${concl}</div></div>`;
  return h;
}
/* 2) 临界生提分拆解：距本一线差几分 + 「相对班均失分最大」的科目。
   不用绝对得分率最低科——某科全班都低(如物理)时，临界生该科低是随大流，非个人短板；
   相对班均失分(bandAvg-个人分)才反映真正拖后腿、且提分空间明确的科。已上线=稳住，未上线=冲刺。 */
function diagCritical(){
  const cur=EX(),stats=cur.stats,st=stu(),line=stats.lineTk;
  const names=[...(stats.critUp||[]),...(stats.critDown||[])].filter(n=>byN(n));
  if(!names.length||!line)return "";
  const subs=(cur.subjects||[]).map(x=>x.n);
  const items=names.map(n=>{
    const s=byN(n),gap=+(line-(s.z||0)).toFixed(1),on=s.z>=line;
    // 相对班均失分：只取该生低于班均的科目（正失分），失分越大越该补
    const gaps=subs.map(sub=>{
      const mine=s.s?.[sub], bavg=stats.subAvg[sub];
      return (mine!=null&&bavg!=null)?{sub,g:+(bavg-mine).toFixed(1)}:null;
    }).filter(x=>x&&x.g>0).sort((a,b)=>b.g-a.g);
    const top=gaps.slice(0,2);
    const noWeak=top.length===0||top[0].g<2;   // 各科都接近班均：整体偏弱，无显著单科短板
    return {n,s,gap,on,top,noWeak};
  }).sort((a,b)=>a.gap-b.gap);   // 差得越少越靠前（最接近上线）
  const onN=items.filter(x=>x.on).length, offN=items.length-onN;
  let h=`<div class="card"><h3>🚀 临界生提分拆解</h3>
    <div class="note" style="margin-bottom:10px">本一临界 <b>${items.length}</b> 人（已上线 ${onN} 人·稳住，未上线 ${offN} 人·冲刺）。「优先补」= <b>相对班级均分失分最大</b>的科目——这才是真正拖后腿、提分空间明确的科（某科全班都低时不算个人短板）。</div>
    <div style="overflow-x:auto"><table style="width:100%;font-size:12.5px;border-collapse:collapse">
    <tr style="background:#f8fafc;color:var(--mut)"><th style="text-align:left;padding:6px 5px">姓名</th><th style="text-align:right;padding:6px 5px">总分</th><th style="text-align:right;padding:6px 5px">距本一线</th><th style="text-align:left;padding:6px 5px">优先补（相对失分）</th></tr>`;
  items.forEach(x=>{
    const gapTxt=x.on?`已超 ${Math.abs(x.gap)}分`:`差 ${Math.abs(x.gap)}分`;
    const gcol=x.on?"#2e7d32":"#c62828";
    const advice=x.noWeak?'<span style="color:var(--mut);font-size:11.5px">整体偏弱·无明显单科短板</span>'
      :x.top.map(q=>`<span class="pf-tag" style="background:${SCOL[q.sub]}18;color:${SCOL[q.sub]}">${q.sub} -${q.g}</span>`).join("");
    h+=`<tr style="border-top:1px solid #eef1f6;cursor:pointer" onclick="jumpStu('${x.n}')">
      <td style="padding:6px 5px;font-weight:700">${x.n}<span style="font-size:10px;color:${gcol};margin-left:3px">${x.on?'稳':'冲'}</span></td>
      <td style="text-align:right;padding:6px 5px">${x.s.z}</td>
      <td style="text-align:right;padding:6px 5px;font-weight:700;color:${gcol}">${gapTxt}</td>
      <td style="padding:6px 5px">${advice}</td></tr>`;
  });
  h+=`</table></div>
    <div class="note" style="margin-top:8px">「稳」=已上线，重在稳住优势科；「冲」=未上线，集中补相对失分大的科。点姓名看完整档案。</div></div>`;
  return h;
}
/* 3) 偏科预警：用变异系数CV(标准差/均值)衡量偏科程度——用到全部6科，比极差(仅两端点)稳健。
   CV越大=各科越不均衡。同时标注强科/弱科方向，便于定点补差。 */
function diagSkew(){
  const cur=EX(),st=stu(),subs=(cur.subjects||[]).map(x=>x.n);
  const half=Math.ceil(st.length/2);
  const cand=st.filter(s=>s.r!=null&&s.r<=half).map(s=>{
    const rates=subs.map(sub=>({sub,rate:s.s?.[sub]!=null?s.s[sub]/FULL[sub]*100:null})).filter(x=>x.rate!=null);
    if(rates.length<3)return null;
    const mean=rates.reduce((a,b)=>a+b.rate,0)/rates.length;
    const sd=Math.sqrt(rates.reduce((a,b)=>a+(b.rate-mean)**2,0)/rates.length);
    const cv=mean>0?+(sd/mean*100).toFixed(1):0;             // 变异系数：相对离散度，跨学生可比
    const sorted=rates.slice().sort((a,b)=>a.rate-b.rate);
    return {n:s.n,r:s.r,cv,mean:+mean.toFixed(1),low:sorted[0],high:sorted[sorted.length-1]};
  }).filter(x=>x&&x.cv>=12).sort((a,b)=>b.cv-a.cv);          // CV≥12% 视为明显偏科
  if(!cand.length)return "";
  let h=`<div class="card"><h3>⚖️ 偏科预警</h3>
    <div class="note" style="margin-bottom:10px">总分位于<b>班级前50%</b>但各科明显不均衡的同学。用<b>变异系数CV</b>=各科得分率标准差/均值（用到全部科目，比极差稳健），CV越大越偏科；这类学生定点补上短板收益最大。</div>`;
  cand.slice(0,12).forEach(x=>{
    const col=x.cv>=20?"#c62828":"#b45309";
    h+=`<div class="rank-row" style="cursor:pointer" onclick="jumpStu('${x.n}')">
      <span class="rk-n">${x.n}</span>
      <div style="flex:1;font-size:11.5px;color:var(--mut)">班名 ${x.r} · 强 <b style="color:${SCOL[x.high.sub]||'#16a34a'}">${x.high.sub}</b> / 弱 <b style="color:${SCOL[x.low.sub]||'#ef4444'}">${x.low.sub}</b></div>
      <span class="rk-v" style="color:${col}">CV ${x.cv}%</span></div>`;
  });
  h+=`<div class="note" style="margin-top:8px">共 ${cand.length} 人入选（CV≥12%，显示前 ${Math.min(12,cand.length)} 人）；点姓名进档案看逐科走势。</div></div>`;
  return h;
}
/* ---------- 学科分析 ---------- */
function vSubject(){
  let h="";
  const exsS=EXAMS(),iCs=exsS.indexOf(CUR_EXAM),BASE=exsS[Math.max(0,iCs-1)], baseE=DATA.exams[BASE], cur=EX();
  const labs=cur.subjects.map(x=>x.n);
  const curR=labs.map(s=>+(cur.stats.subAvg[s]/FULL[s]*100).toFixed(1));
  const basR=labs.map(s=>+(baseE.stats.subAvg[s]/FULL[s]*100).toFixed(1));
  const radarRows=labs.map((s,i)=>{const d=+(curR[i]-basR[i]).toFixed(1),up=d>0.05,dn=d<-0.05,col=up?"#16a34a":dn?"#dc2626":"#94a3b8";
    return `<div class="rr-row"><span class="rr-n"><i style="background:${SCOL[s]||"#94a3b8"}"></i>${s}</span><b>${curR[i]}%</b><span class="rr-d" style="color:${col}">${up?"▲":dn?"▼":"—"} ${Math.abs(d).toFixed(1)}</span></div>`;}).join("");
  h+=`<div class="panel radar-panel"><div class="panel-h"><span>班级学科能力画像</span><span class="panel-tag">得分率 % · 本次 vs ${BASE}</span></div>
    <div class="radar-body"><div class="radar-l"><canvas id="cvRadar" class="chart" height="260" style="width:100%;height:260px"></canvas>${chartLegend([{name:BASE,color:"#94a3b8"},{name:CUR_EXAM,color:"#1e3a8a"}])}</div>
    <div class="radar-r"><div class="rr-head"><span>学科</span><span>本次</span><span>较上场</span></div>${radarRows}</div></div></div>`;
  chartDraw("cvRadar",{labels:labs,max:100,series:[{name:BASE,color:"#94a3b8",fill:"rgba(148,163,184,.12)",data:basR},{name:CUR_EXAM,color:"#1e3a8a",fill:"rgba(30,58,138,.14)",data:curR}]},drawRadar);
  h+=trendGrid(`📈 各科得分率走势`, SUBJ_SCORED.map(s=>({name:s,color:SCOL[s],data:examSubjRate(s)})), {id:"cvSubjRate",tag:`得分率 % · ${EXAMS().length}场`,cols:2,cellH:118,yFix:[0,100],unit:"%",cls:"sj-trend"});
  EX().subjects.forEach(x=>{
    const d=x.dist,t=d.A+d.B+d.C+d.D;
    h+=`<div class="card"><div class="subj-card">
      <div class="ic" style="background:${SCOL[x.n]}">${x.n[0]}</div>
      <div class="bd">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:16px">${x.n}</b><span style="color:var(--mut);font-size:12px">满分 ${x.full}</span></div>
        <div style="font-size:13px;margin-top:3px">班均 <b style="font-size:18px;color:${SCOL[x.n]}">${x.avg}</b> · 最高 ${x.max}(${x.maxN}) · 最低 ${x.min} · 后1/4 ${x.weakN} 人</div>
        <div class="dist"><i style="width:${d.A/t*100}%;background:#43a047" title="A档 ${d.A}人"></i><i style="width:${d.B/t*100}%;background:#1e88e5" title="B档 ${d.B}人"></i><i style="width:${d.C/t*100}%;background:#ffd54f" title="C档 ${d.C}人"></i><i style="width:${d.D/t*100}%;background:#cfd8dc" title="D档 ${d.D}人"></i></div>
        <div style="font-size:11px;color:var(--mut);margin-top:3px">A ${d.A}人 · B ${d.B}人 · C ${d.C}人 · D ${d.D}人</div>
      </div></div></div>`;
  });
  h+=diagBottleneck()+diagCritical()+diagSkew();
  return h;
}

/* ---------- 历次成绩总表（按最新成绩排序 + 色阶 + 班级/年级排名 + 迷你走势） ---------- */
let CUR_HSUB="总分";
function heatColor(v,mn,mx){if(v==null||!isFinite(v))return null;const t=mx>mn?(v-mn)/(mx-mn):.5;const c1=[224,90,71],c2=[255,214,90],c3=[102,187,106];const mix=(a,b,f)=>a.map((x,i)=>Math.round(x+(b[i]-x)*f));const rgb=t<.5?mix(c1,c2,t*2):mix(c2,c3,(t-.5)*2);return `rgb(${rgb.join(",")})`;}
function fillGaps(a){const out=a.slice();let last=null;for(let i=0;i<out.length;i++){if(out[i]==null){const nx=out.slice(i+1).find(v=>v!=null);out[i]=last!=null?last:(nx!=null?nx:null);}else last=out[i];}return out.filter(v=>v!=null);}
function hsRows(){
  const sub=CUR_HSUB,getv=st=>sub==="总分"?st.z:(st.s?st.s[sub]:null);
  const exs=EXAMS(),lastE=EX();
  const rows=lastE.students.map(s=>{
    const vals=exs.map(e=>{const st=(DATA.exams[e].students||[]).find(x=>x.n===s.n);return st?getv(st):null;});
    return {name:s.n,vals,latest:vals[vals.length-1]};
  });
  // 最新一场班内排名：总分用官方班名，单科现场计算（同分同名次）
  if(sub==="总分"){rows.forEach(r=>{const st=lastE.students.find(x=>x.n===r.name);r.rank=(st&&st.r!=null)?st.r:null;r.gr=(st&&st.l!=null)?st.l:null;});}
  else{
    const arr=rows.filter(r=>r.latest!=null).sort((a,b)=>b.latest-a.latest);
    const rk={};let pv=null,pk=0;
    arr.forEach((r,i)=>{if(pv!==null&&r.latest===pv)rk[r.name]=pk;else{pk=i+1;rk[r.name]=pk;pv=r.latest;}});
    rows.forEach(r=>{r.rank=rk[r.name]||null;r.gr=null;});
  }
  rows.sort((a,b)=>{const na=a.latest==null||(typeof a.latest==="number"&&a.latest!=a.latest);const nb=b.latest==null||(typeof b.latest==="number"&&b.latest!=b.latest);if(na&&nb)return 0;if(na)return 1;if(nb)return -1;return b.latest-a.latest;});
  return rows;
}
function setHS(x){CUR_HSUB=x;refresh();}
function vHist(){
  const exs=EXAMS(),sub=CUR_HSUB,last=exs[exs.length-1];
  const rows=hsRows();
  const all=rows.flatMap(r=>r.vals).filter(v=>v!=null&&isFinite(v));
  const mn=all.length?Math.min.apply(null,all):0,mx=all.length?Math.max.apply(null,all):1;
  const cr=exs.map(e=>rankMap(e,sub));      // 每场班内排名
  const gm=exs.map(e=>gradeMap(e));          // 每场年级（理科）名次
  let h=`<div class="card"><h3>📋 历次成绩总表</h3>
    <div class="hs-chips">${["总分"].concat(SUBJ_SCORED).map(x=>`<button class="${x===sub?"on":""}" onclick="setHS('${x}')">${x}</button>`).join("")}</div>
    <div class="note" style="margin:6px 0 0">按<b>最新一场（${last}）${sub}成绩</b>由高到低排名 · 每格含<b>分数</b>（底色 绿高→红低）+<b>班排 / 年级排</b> · 表格<b>左右滑动</b>查看</div>`;
  h+=`<div class="panel"><div class="hs-wrap"><table class="hs-table">
    <thead><tr><th class="hs-rk">名次</th><th class="hs-name">姓名</th>${exs.map(e=>`<th title="${e}">${shortEx(e)}</th>`).join("")}<th>走势</th></tr></thead><tbody>`;
  rows.forEach((r,i)=>{
    const tds=r.vals.map((v,j)=>{
      const bg=heatColor(v,mn,mx);
      const c=cr[j][r.name],g=gm[j][r.name];
      const sub2=(c!=null?`班${c}`:"")+(c!=null&&g!=null?" ":"" )+(g!=null?`年${g}`:"");
      return `<td class="hs-td"${bg?` style="background:${bg}"`:""}>${v!=null?`<b>${v}</b>`:`<span style="color:#cbd5e1">—</span>`}${sub2?`<span class="hs-rkmini">${sub2}</span>`:""}</td>`;
    }).join("");
    const sp=fillGaps(r.vals);
    h+=`<tr><td class="hs-rk">${r.latest!=null?i+1:"—"}</td><td class="hs-name">${r.name}</td>${tds}<td><canvas id="hsSp${i}" class="hs-spark" height="30" style="width:96px;height:30px" data-sp='${JSON.stringify(sp)}'></canvas></td></tr>`;
  });
  h+=`</tbody></table></div>
    <div class="hs-foot">每格：<b>分数</b>（底色绿高→红低）· <b>班X</b>=该场班内名次（<b>统一按当前16班口径</b>排名，含高二四场均在现班${stu().length}人内；单科按分数同分同名次）· <b>年X</b>=年级理科名次 · 走势=历次${sub}分数迷你折线</div></div></div>`;
  rows.forEach((r,i)=>{const sp=fillGaps(r.vals);if(sp.length>=2)chartDraw("hsSp"+i,{color:"#1e3a8a",data:sp},drawSpark);});
  return h;
}

/* ---------- 家长通报 ---------- */
function vReport(){
  const r=EX().report;
  return `<div class="card report">
    <div class="rh"><div class="a">${r.title}</div><div class="b">${r.sub}</div></div>
    ${r.paras.map(p=>`<p>${p}</p>`).join("")}
    ${r.groups.map(g=>`<div class="names"><b>${g.t}（${g.names.length}人）</b><br>${g.names.join("、")}</div>`).join("")}
    <p style="font-size:12px;color:var(--mut);text-indent:0">${r.tip}</p>
  </div>`;
}

/* ---------- 趋势分析（折线/柱状图表，多场考试多维走势） ---------- */
function vTrend(){
  const exs=DATA.meta.examOrder, iCv=Math.max(0,exs.indexOf(CUR_EXAM)), BASE=exs[Math.max(0,iCv-1)];
  const baseE=DATA.exams[BASE], cur=EX();
  const subjects=cur.subjects||[];
  const C1="#1e3a8a",YI="#43a047",CI="#1e88e5";
  let h=`<div class="card"><h3>📈 趋势分析</h3>
    <div class="note" style="margin-bottom:8px">基于 ${exs.length} 场考试（${exs.join(" → ")}）的多维走势分析，看清班级整体走向与临界生动态。</div></div>`;
  h+=`<div class="panel"><div class="panel-h"><span>班级总均分走势</span><span class="panel-tag">${exs[0]} → ${CUR_EXAM}</span></div>
    ${scCv("cvAvg",168)}${chartLegend([{name:"班级均分",color:C1}])}</div>`;
  chartDraw("cvAvg",{labels:exs,series:[{name:"班级均分",color:C1,data:exs.map(e=>DATA.exams[e].stats.avg)}]},drawLineChart);
  h+=`<div class="panel"><div class="panel-h"><span>达线人数走势</span><span class="panel-tag">人次</span></div>
    ${scCv("cvLine",168)}${chartLegend([{name:"本一",color:YI},{name:"本科",color:CI}])}</div>`;
  chartDraw("cvLine",{labels:exs,series:[{name:"本一",color:YI,data:exs.map(e=>DATA.exams[e].stats.benyi)},{name:"本科",color:CI,data:exs.map(e=>DATA.exams[e].stats.benke)}]},drawLineChart);
  const subjList=subjects.map(x=>x.n), baseAvg=baseE.stats.subAvg, curAvg=cur.stats.subAvg;
  h+=`<div class="panel"><div class="panel-h"><span>各科均分对比</span><span class="panel-tag">${BASE} vs ${CUR_EXAM}</span></div>
    <canvas id="cvSubj" class="chart" height="190" style="width:100%;height:190px"></canvas>${chartLegend([{name:BASE,color:"#94a3b8"},{name:CUR_EXAM,color:C1}])}</div>`;
  chartDraw("cvSubj",{labels:subjList,series:[{name:BASE,color:"#94a3b8",data:subjList.map(s=>baseAvg[s]||0)},{name:CUR_EXAM,color:C1,data:subjList.map(s=>curAvg[s]||0)}]},drawBarChart);
  const trendSubs=SUBJ_SCORED;
  h+=trendGrid(`📈 各科均分走势`, trendSubs.map(s=>({name:s,color:SCOL[s],data:examSubjAvg(s)})), {id:"cvSubjTrend",tag:`原始分 · ${exs.length}场`,cols:1,cellH:118});
  h+=`<div class="note">每科独立纵轴（语数英按150满分、物化地按100满分自适应），看各科<b>走势形</b>更直观；强弱对比见「学科分析 → 得分率走势」。</div>`;
  const dlist=["A","B","C","D"], dcol={A:"#43a047",B:"#1e88e5",C:"#f59e0b",D:"#cfd8dc"};
  h+=`<div class="panel"><div class="panel-h"><span>${CUR_EXAM} · 单科分数段分布</span><span class="panel-tag">A/B/C/D</span></div>
    <canvas id="cvDist" class="chart" height="190" style="width:100%;height:190px"></canvas>${chartLegend(dlist.map(d=>({name:d+"档",color:dcol[d]})))}</div>`;
  chartDraw("cvDist",{labels:subjects.map(x=>x.n),stacked:true,series:dlist.map(d=>({name:d,color:dcol[d],data:subjects.map(x=>x.dist[d]||0)}))},drawBarChart);
  const ranked=cur.students.filter(s=>s.p!=null).slice().sort((a,b)=>b.p-a.p);
  const top=ranked.filter(s=>s.p>0).slice(0,8), bot=ranked.filter(s=>s.p<0).slice().reverse().slice(0,8), maxP=Math.max(1,...ranked.map(s=>Math.abs(s.p)));
  h+=`<div class="panel"><div class="panel-h"><span>进步之星（班名提升）</span><span class="panel-tag">前 ${top.length} 名</span></div>`;
  h+=top.length?top.map(s=>`<div class="rank-row"><span class="rk-n">${s.n}</span><div class="rk-bar"><i class="up" style="width:${Math.abs(s.p)/maxP*100}%"></i></div><span class="rk-v up">+${s.p}</span></div>`).join(""):`<div class="empty">暂无进步数据</div>`;
  h+=`</div><div class="panel"><div class="panel-h"><span>退步提醒（班名下滑）</span><span class="panel-tag">前 ${bot.length} 名</span></div>`;
  h+=bot.length?bot.map(s=>`<div class="rank-row"><span class="rk-n">${s.n}</span><div class="rk-bar"><i class="down" style="width:${Math.abs(s.p)/maxP*100}%"></i></div><span class="rk-v down">${s.p}</span></div>`).join(""):`<div class="empty">暂无退步数据</div>`;
  h+=`</div>`;
  const cu=cur.stats.critUp||[], cd=cur.stats.critDown||[];
  h+=`<div class="panel"><div class="panel-h"><span>本一临界生聚焦</span><span class="panel-tag">本一±10分</span></div>
    <div class="note" style="margin-bottom:6px">本一线上 ${cu.length} 人 · 本一线下 ${cd.length} 人。临界生提分性价比最高，建议一对一帮扶。</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">${cu.map(n=>`<span class="chip" style="background:#e8f5e9;border:1.5px solid #a5d6a7;color:#2e7d32;cursor:pointer" onclick="jumpStu('${n}')">${n} ▲</span>`).join("")}${cd.map(n=>`<span class="chip" style="background:#ffebee;border:1.5px solid #ef9a9a;color:#c62828;cursor:pointer" onclick="jumpStu('${n}')">${n} ▼</span>`).join("")||'<span class="empty">无</span>'}</div></div>`;
  return h;
}

/* ---------- 点名 ---------- */
let ROLL_DATE=todayStr();
let ROLL_MONTH=todayStr().slice(0,7);           /* 请假月度统计当前月份 YYYY-MM */
/* 点名只有「到 / 请（请假）」两态：用户要求去掉迟到与缺席。历史数据里残留的「迟/缺」保留样式只读显示，不再可切换。 */
const ST={到:{c:"#e8f5e9",t:"#2e7d32",s:"✓"},请:{c:"#e3f2fd",t:"#1565c0",s:"请"},迟:{c:"#fff3e0",t:"#ef6c00",s:"△"},缺:{c:"#ffebee",t:"#c62828",s:"✗"}};
const ST_CYC=["到","请"];
/* 违纪记录类型/处理（班级内部台账，家长版不可见） */
const DISC_TYPES=["迟到","旷课","课堂违纪","作业未交","携带手机","打架冲突","其他"];
const DISC_DEALS=["口头提醒","书面检讨","通报批评","联系家长","其他"];
/* 点名页 · 请假月度统计：按 ROLL_MONTH 汇总每人 请/缺/迟 次数（数据来自 g16_roll） */
function rollMonthStats(){
  const ROLL=LS("g16_roll",{});
  const names=rollRoster();  /* 空座位不计入考勤统计 */
  const stat={};names.forEach(n=>stat[n]={请:0,天:0});
  Object.keys(ROLL).forEach(d=>{
    if(d.slice(0,7)!==ROLL_MONTH)return;
    const m=ROLL[d]||{};
    names.forEach(n=>{const st=m[n];if(!st)return;if(st==="请"){stat[n].请++;stat[n].天++;}});
  });
  return stat;
}
function rollMonthHTML(){
  const stat=rollMonthStats(),names=rollRoster();
  const rows=names.map(n=>({n,...stat[n]})).filter(x=>x.天>0).sort((a,b)=>b.天-a.天);
  const tot=rows.reduce((o,x)=>({请:o.请+x.请}),{请:0});
  // 月份可选项（从现有数据里出现的月份 + 当前月）
  const months=new Set(Object.keys(LS("g16_roll",{})).map(d=>d.slice(0,7)));months.add(todayStr().slice(0,7));
  const mlist=Array.from(months).sort().reverse();
  let h=`<div class="card" style="margin-top:12px">
    <h3>📅 请假 / 考勤月度统计</h3>
    <div class="toolbar" style="margin-bottom:8px">
      <select class="sel" id="rollMonth" onchange="ROLL_MONTH=this.value;refresh()" style="flex:0 0 130px">
        ${mlist.map(m=>`<option value="${m}" ${m===ROLL_MONTH?"selected":""}>${m.replace("-","年")}月</option>`).join("")}
      </select>
      <span style="font-size:13px;color:var(--mut);margin-left:auto">本月涉及 <b style="color:var(--ink)">${rows.length}</b> 人次</span>
    </div>
    <div class="grid3" style="margin-bottom:8px">
      ${kpi(tot.请,"请假次数")}
    </div>`;
  if(!rows.length)h+=`<div class="empty">${ROLL_MONTH.replace("-","年")}月暂无请假记录。</div>`;
  else{
    h+=`<div style="overflow-x:auto"><table class="subj-table"><thead><tr><th>姓名</th><th>请假</th></tr></thead><tbody>`;
    rows.forEach(x=>{h+=`<tr><td>${esc(x.n)}</td><td style="font-weight:800">${x.请||"—"}</td></tr>`;});
    h+=`</tbody></table></div>`;
  }
  h+=`<div class="toolbar" style="margin-top:8px"><button class="act-btn" onclick="exportRollMonth()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出本月统计</span></button></div>`;
  h+=`</div>`;
  return h;
}
function exportRollMonth(){
  const stat=rollMonthStats(),names=rollRoster();
  const rows=[["姓名","请假次数"]];
  names.forEach(n=>{const x=stat[n];if(x.天>0)rows.push([n,x.请]);});
  if(rows.length===1){cfmNotice(ROLL_MONTH+" 暂无考勤异常记录可导出");return;}
  xlsxDownload(`考勤月度统计_${ROLL_MONTH}.xlsx`,[{name:ROLL_MONTH+"月度统计",rows}]);
  toast("📊 月度考勤统计已导出");
}
function vRoll(){
  const ROLL=LS("g16_roll",{});const map=ROLL[ROLL_DATE]||{};
  const rosterN=rollRoster();const seated=seatedSet();
  /* 空座位不计入总人数：座位已空但仍在成绩名单的人只在下方「未排座位名单」可点，不进应到统计 */
  const unseated=roster().filter(n=>!seated.has(n));
  let cnt={到:0,迟:0,缺:0,请:0};rosterN.forEach(n=>{const stt=map[n]||"到";cnt[stt]++;});
  const total=rosterN.length, present=cnt.到;
  const rate=total?Math.round(present/total*100):0;
  const st=seatData();  /* 与班级座位表同源：排座调整/云端同步后点名页同步变化 */
  const aisle=i=>(i===4||i===7)?'border-left:4px solid #334155;':'';
  function seatCell(n){
    const stt=map[n]||"到",sx=ST[stt];
    return `<div class="seat" style="background:${sx.c};border:2px solid ${stt==="到"?"#c8e6c9":"#888"};cursor:pointer" onclick="rollTap('${n}')">
      <div class="nm" style="color:${sx.t}">${n}</div><div class="wk" style="font-weight:800;color:${sx.t}">${sx.s}</div></div>`;
  }
  let h=`<div class="card">
    <div class="toolbar">
      <input class="sel" type="date" id="rollDate" value="${ROLL_DATE}" onchange="ROLL_DATE=this.value;refresh()">
      <button class="sel" style="background:#fff;border:1.5px solid #e2e8f0;cursor:pointer;flex:0;min-width:96px" onclick="rollResetDay()">重置当日</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 10px;font-size:13px">
      <span style="color:var(--ok);font-weight:700">到 ${cnt.到}</span>
      <span style="color:#1565c0;font-weight:700">请 ${cnt.请}</span>
      <span style="margin-left:auto;font-weight:800">出勤率 ${rate}%</span>
    </div>
    <div class="note" style="margin-bottom:6px">默认全员「到」；点座位切换：到 ↔ 请（请假）。</div>
    <div class="seat-scroll"><div class="seat-grid2">`;
  const fr=n=>{const stt=map[n]||"到",sx=ST[stt];return `<div class="seat front-seat" style="background:${sx.c};border:2px solid ${stt==="到"?"#c8e6c9":"#888"};cursor:pointer" onclick="rollTap('${n}')"><div class="nm" style="color:${sx.t}">${n}</div><div class="wk" style="font-weight:800;color:${sx.t}">${sx.s}</div></div>`;};
  st.rows.forEach(r=>{h+=`<div class="seat-label">${r[0]}</div>`;r.slice(1).forEach((n,i)=>{h+=`<div style="${aisle(i+1)}">${n?seatCell(n):'<div class="seat empty-s">空座</div>'}</div>`;});});
  h+=`<div class="seat-label" style="background:transparent;border:none"></div>`;
  h+=fr(st.front[0]);
  h+=`<div class="podium-span">讲 台</div>`;
  h+=fr(st.front[1]);
  h+=`</div></div>`;
  if(unseated.length){h+=`<div class="sec-title">座位已空 / 未排座（${unseated.length}人 · 不计入上方应到人数）</div><div style="display:flex;flex-wrap:wrap;gap:6px">`;unseated.forEach(n=>{const stt=map[n]||"到";h+=`<span class="chip" style="background:${ST[stt].c};border:2px solid ${stt==="到"?"#c8e6c9":"#888"};color:${ST[stt].t};cursor:pointer" onclick="rollTap('${n}')">${n} ${ST[stt].s}</span>`;});h+=`</div><div class="note" style="margin-top:4px">这些同学当前座位为空，仍可点名记录，但不计入应到总数与出勤率。</div>`;}
  h+=`<div class="toolbar" style="margin-top:10px"><button class="act-btn" onclick="exportRoll()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  /* ---- 请假 / 考勤月度统计（整体，不点名；按 g16_roll 汇总） ---- */
  h+=rollMonthHTML();
  /* ---- 课堂表同步（看板）面板：手动填入同步链接，点名字自动提交同步 ---- */
  const SYNC_URL=LS("g16_sync_url","")||"", SYNC_AUTO=LS("g16_sync_auto","1")!=="0", SYNC_T=LS("g16_sync_t","")||"", SYNC_MODE=LS("g16_sync_mode","manual");
  const SYNC_TA_ATTR=SYNC_MODE==='auto'?'readonly style="width:100%;min-height:48px;resize:vertical;background:#eef2ff;color:#3730a3;font-weight:600"':'style="width:100%;min-height:48px;resize:vertical"';
  const SYNC_TA_VAL=SYNC_MODE==='auto'?SYNC_autoText():SYNC_T;
  const SYNC_ISWE=["周六","周日"].includes(["周日","周一","周二","周三","周四","周五","周六"][new Date().getDay()]);
  const leaveNames=rollRoster().filter(n=>{const st=map[n]||"到";return st==="请";});
  h+=`<div class="card sync-card" style="margin-top:14px">
    <h3>🔄 课堂表同步（看板）<span class="sync-status" id="syncStatus"><span class="dot"></span><span class="txt">未连接</span></span></h3>
    <div class="note" style="margin-bottom:10px">粘贴电脑端「手机同步填写」的链接（含 <b>?t=</b> 口令）后点「连接」。链接只存本机，<b>连一次之后下次打开页面会自动重连</b>。点名时勾选「自动同步」，点每个名字都会把当前请假名单 / 应到人数推送到看板。</div>
    <div class="toolbar">
      <input class="sel" id="syncUrl" placeholder="https://sunwei-max.github.io/ketangbiao-sync/?t=xxx" value="${esc(SYNC_URL)}" oninput="LSset('g16_sync_url',this.value)" style="flex:2;min-width:160px">
      <button class="sel" style="background:var(--c1);border:none;color:#fff;cursor:pointer;min-height:44px;flex:0 0 auto" onclick="SYNC_connect()">连接</button>
    </div>
    <div class="sync-live">
      <div class="cap">当前看板内容（实时）</div>
      <div class="row"><div class="k">标语 / 留言</div><div class="v dim" id="liveT">（等待连接…）</div></div>
      <div class="row"><div class="k">请假学生</div><div class="v dim" id="liveLeave">（等待连接…）</div></div>
      <div class="row"><div class="k">应到人数</div><div class="v dim" id="liveExp">（等待连接…）</div></div>
    </div>
    <div class="field" style="margin-bottom:8px">
      <label style="display:block;font-size:13px;font-weight:700;margin-bottom:5px">标语 / 留言（推送到看板，可留空保留原内容）</label>
      <div class="seg" style="margin-bottom:6px"><button class="${SYNC_MODE==='auto'?'':'seg-on'}" onclick="SYNC_setMode('manual')">✍️ 手动标语</button><button class="${SYNC_MODE==='auto'?'seg-on':''}" onclick="SYNC_setMode('auto')">🗓 自动填</button></div>
      <div class="note" id="syncModeTip" style="margin-bottom:5px">${SYNC_MODE==='auto'?(SYNC_ISWE?"周末自动填当天全天课表学科串（周六/周日各自），如「语数英·物地」；按日期自动更新。":"工作日自动填高三励志标语，每天换一条；点下方「换一条」可手动挑选。"):"手写标语存本机；切到「自动填」后周末显示全天课表、工作日显示励志标语，切回来这段文字不丢。"}</div>
      <textarea id="syncT" class="sel" ${SYNC_TA_ATTR} oninput="SYNC_onTA(this.value)">${esc(SYNC_TA_VAL)}</textarea>
      ${SYNC_MODE==='auto'&&!SYNC_ISWE?`<div class="toolbar" style="margin-top:6px"><button class="sel" style="background:var(--c1);border:none;color:#fff;font-weight:700;cursor:pointer;min-height:40px" onclick="SYNC_nextSlogen()">🔄 换一条标语</button></div>`:""}
    </div>
    <div class="toolbar">
      <input class="sel sync-readonly" id="syncLeave" value="${esc(leaveNames.join("、"))}" readonly placeholder="点名后自动生成请假名单">
      <input class="sel sync-readonly" id="syncExp" value="${total}" readonly placeholder="应到人数" style="flex:0 0 96px">
    </div>
    <div style="display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap">
      <button class="sel" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700;cursor:pointer;min-height:44px;flex:1;min-width:120px" onclick="SYNC_submit()">📤 提交同步</button>
      <label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-size:13px;white-space:nowrap"><input type="checkbox" id="syncAuto" ${SYNC_AUTO?"checked":""} onchange="LSset('g16_sync_auto',this.checked?'1':'0')" style="accent-color:var(--c1)"> 自动同步（点名字时提交）</label>
    </div>
  </div>`;
  /* ---- 外部应用入口：仅 16班显示（用户要求放进 16班工作台；8班 CLS 不同自动跳过） ---- */
  if(CLS!=="高三8班"){
    h+=`<div class="card" style="margin-top:14px">
      <h3>🔗 ${esc(EXT_APP_NAME)}</h3>
      <div class="note" style="margin-bottom:10px">点击下方按钮在新标签页打开该应用（链接仅存本机展示）。</div>
      <div class="toolbar">
        <input class="sel sync-readonly" value="${esc(EXT_APP_URL)}" readonly style="flex:1;min-width:120px">
        <button class="sel" style="background:var(--c1);border:none;color:#fff;cursor:pointer;min-height:44px;flex:0 0 auto" onclick="window.open(EXT_APP_URL,'_blank')">打开 ↗</button>
      </div>
    </div>`;
  }
  h+=`</div>`;
  return h;
}
/* ---------- 课堂表同步（看板）：最小 MQTT 3.1.1 over WebSocket 客户端，复刻手机同步填写协议 ---------- */
let SYNC_conns=[], SYNC_live={}, SYNC_inputLoaded=false, SYNC_token="", SYNC_publishOnReady=false, SYNC_autoconn_done=false;
const SYNC_BROKERS=[{name:"hivemq",url:"wss://broker.hivemq.com:8884/mqtt"},{name:"emqx",url:"wss://broker.emqx.io:8084/mqtt"}];
function SYNC_u(s){return Array.from(new TextEncoder().encode(s));}
function SYNC_v(n){var r=[];do{var b=n&127;n>>=7;if(n)b|=128;r.push(b);}while(n);return r;}
function SYNC_C(){var p=SYNC_u("MQTT"),c=SYNC_u("mb"+Date.now()+Math.random().toString(36).slice(2,6));var h=[0,4].concat(p,[4,2,0,60]);var d=[(c.length>>8)&255,c.length&255].concat(c);return new Uint8Array([16].concat(SYNC_v(h.length+d.length),h,d));}
function SYNC_S(){var subs=[SYNC_token,SYNC_token+"_scr"];var body=[0,1];subs.forEach(function(t){var a=SYNC_u(t);var pl=[(a.length>>8)&255,a.length&255].concat(a);pl.push(0);body=body.concat(pl);});return new Uint8Array([130].concat(SYNC_v(body.length),body));}
function SYNC_P(obj,retain,topic){var a=SYNC_u(topic||SYNC_token);var tf=[(a.length>>8)&255,a.length&255].concat(a);var pb=SYNC_u(JSON.stringify(obj));var body=tf.concat(pb);var fh=0x30|(retain?1:0);return new Uint8Array([fh].concat(SYNC_v(body.length),body));}
function SYNC_decode(arr){try{return new TextDecoder("utf-8",{fatal:false}).decode(arr);}catch(e){return "";}}
function SYNC_parsePublish(buf){var off=1,mult=1,len=0,b;do{b=buf[off++];len+=(b&127)*mult;mult*=128;}while(b&128);var tlen=(buf[off]<<8)|buf[off+1];off+=2;var topic=SYNC_decode(buf.slice(off,off+tlen));off+=tlen;if(((buf[0]>>1)&3)>0)off+=2;var payload=SYNC_decode(buf.slice(off));return{topic:topic,payload:payload};}
function SYNC_tokenFromUrl(u){try{var p=new URL(u).searchParams.get("t");return (p||"").trim();}catch(e){var m=(u||"").match(/[?&]t=([^&]+)/);return m?decodeURIComponent(m[1]):"";}}
function SYNC_setStatus(txt,cls){var el=document.getElementById("syncStatus");if(!el)return;el.className="sync-status "+(cls||"");var t=el.querySelector(".txt");if(t)t.textContent=txt;}
function SYNC_anyReady(){for(var i=0;i<SYNC_conns.length;i++){if(SYNC_conns[i].ready)return true;}return false;}
function SYNC_renderLive(){var lt=document.getElementById("liveT"),ll=document.getElementById("liveLeave"),le=document.getElementById("liveExp");if(!lt)return;
  function set(el,v){if(v&&v.trim()!==""){el.textContent=v;el.className="v";}else{el.textContent="（无）";el.className="v dim";}}
  set(lt,SYNC_live.t);set(ll,SYNC_live.leave);set(le,SYNC_live.expected);}
function SYNC_onData(o){if(o.t!=null)SYNC_live.t=o.t;if(o.leave!=null)SYNC_live.leave=o.leave;if(o.expected!=null)SYNC_live.expected=o.expected;
  SYNC_renderLive();
  if(!SYNC_inputLoaded){var ta=document.getElementById("syncT");if(ta&&!ta.value.trim()&&SYNC_live.t&&LS("g16_sync_mode","manual")!=="auto")ta.value=SYNC_live.t;SYNC_inputLoaded=true;}
  SYNC_setStatus("已连接 · 实时同步中（"+SYNC_conns.filter(function(c){return c.ready;}).length+"/"+SYNC_conns.length+"）","ok");}
function SYNC_openConn(cn){if(!SYNC_token)return;try{var ws=new WebSocket(cn.cfg.url,["mqtt"]);cn.ws=ws;ws.binaryType="arraybuffer";
  ws.onopen=function(){cn.retry=0;ws.send(SYNC_C());};
  ws.onmessage=function(ev){var buf=new Uint8Array(ev.data);var type=buf[0]>>4;
    if(type===2){ws.send(SYNC_S());cn.ready=true;SYNC_refreshStatus();
      if(SYNC_publishOnReady){SYNC_publishOnReady=false;SYNC_publish(SYNC_rollPayload());toast("✅ 已同步到看板");}}
    else if(type===3){try{var p=SYNC_parsePublish(buf);var o={};try{o=JSON.parse(p.payload)||{};}catch(e){}if(p.topic===SYNC_token||p.topic===SYNC_token+"_scr")SYNC_onData(o);}catch(e){}}};
  ws.onclose=function(){cn.ready=false;SYNC_refreshStatus();SYNC_scheduleReconnect(cn);};
  ws.onerror=function(){cn.ready=false;SYNC_refreshStatus();try{ws.close();}catch(e){}};
}catch(err){cn.ready=false;SYNC_refreshStatus();SYNC_scheduleReconnect(cn);}}
function SYNC_refreshStatus(){var okN=0;for(var i=0;i<SYNC_conns.length;i++){if(SYNC_conns[i].ready)okN++;}
  if(SYNC_conns.length===0){SYNC_setStatus("未连接","wait");if(typeof RD_syncBadge==="function")RD_syncBadge();return;}
  if(okN>0)SYNC_setStatus("已连接 · 实时同步中（"+okN+"/"+SYNC_conns.length+"）","ok");
  else SYNC_setStatus("连接中…（多线路重试中）","wait");
  if(typeof RD_syncBadge==="function")RD_syncBadge();}
function SYNC_scheduleReconnect(cn){if(cn.timer)clearTimeout(cn.timer);cn.retry++;cn.timer=setTimeout(function(){SYNC_openConn(cn);},Math.min(8000,1000*cn.retry));}
function SYNC_connect(url){if(url==null){var urlEl=document.getElementById("syncUrl");url=urlEl?urlEl.value.trim():"";}SYNC_token=SYNC_tokenFromUrl(url);
  if(!SYNC_token){SYNC_setStatus("未检测到 ?t= 口令","err");return;}
  LSset("g16_sync_url",url);SYNC_setStatus("连接中…","wait");
  SYNC_conns.forEach(function(c){try{c.ws&&c.ws.close();}catch(e){}});SYNC_conns=[];
  SYNC_BROKERS.forEach(function(b){var cn={cfg:b,ws:null,ready:false,retry:0,timer:null};SYNC_conns.push(cn);SYNC_openConn(cn);});}
function SYNC_publish(obj,topic){if(!SYNC_token){SYNC_setStatus("未连接","err");return false;}if(!SYNC_anyReady()){SYNC_setStatus("暂无可用线路","err");return false;}
  var pkt=SYNC_P(obj,true,topic),sent=0;SYNC_conns.forEach(function(cn){if(cn.ready&&cn.ws&&cn.ws.readyState===1){try{cn.ws.send(pkt);sent++;}catch(e){}}});
  return sent>0;}
function SYNC_rollPayload(){var m=LS("g16_roll",{})[ROLL_DATE]||{};var nm=rollRoster();var leave=nm.filter(function(n){var st=m[n]||"到";return st==="请";});
  var auto=LS("g16_sync_mode","manual")==="auto";var ta=document.getElementById("syncT");
  var t=auto?SYNC_autoText():(ta?ta.value.trim():"");
  /* 与点名页同源：应到人数/请假名单都取 rollRoster()（实际在座，空座不计数；含在座转学生）；
     标语 t：自动模式按当前时间实时生成课程预告，手动模式取输入框内容；两者都不落盘覆盖对方。 */
  var o={};if(t)o.t=t;o.leave=leave.length?leave.join("、"):" ";o.expected=nm.length;return o;}
function SYNC_submit(){var ta=document.getElementById("syncT");if(ta&&LS("g16_sync_mode","manual")!=="auto")LSset("g16_sync_t",ta.value.trim());var ok=SYNC_publish(SYNC_rollPayload());if(ok){SYNC_setStatus("已提交 · 同步中…","ok");toast("✅ 已同步到看板");}else{toast("⚠ 同步失败，请确认已连接");}}
/* ---------- 看板自动填：周末=当天全天课表学科串；工作日=高三励志标语（按日期轮换/手动选） ---------- */
/* 高三励志标语库（按日期稳定轮换，可选「换一条」手动挑） */
const SYNC_SLOZENS=[
  "乾坤未定，你我皆是黑马",
  "不负韶华，顶峰相见",
  "今天的努力，是明日的底气",
  "熬过无人问津，才有诗和远方",
  "此刻披星戴月，来日金榜题名",
  "把题目做透，把心态练稳",
  "稳住节奏，步步为营",
  "再刷一道题，就离梦想近一步",
  "你流过的汗，都会变成光",
  "追风赶月莫停留，平芜尽处是春山",
  "长风破浪会有时，直挂云帆济沧海",
  "会的全对，不会的蒙对",
  "细节定胜负，规范拿满分",
  "一寸光阴一寸金，寸金难买寸光阴",
  "与其焦虑未来，不如专注现在",
  "把每一天当成高考前一天",
  "心之所向，素履以往",
  "错题是最好的提分素材",
  "静下心来，答案自现",
  "今天的坚持，明天的惊喜",
  "拼一把，对得起这三个字：高三",
  "不怕慢，就怕站",
  "把会做的做对，就是胜利",
  "星光不问赶路人，时光不负有心人",
  "越努力，越幸运",
  "坚持到最后，就是对得起自己",
  "稳得住心态，拿得下分数",
  "为梦想拼一次，无怨无悔",
  "每一分都算数，每一题都值得",
  "六月试锋芒，今朝当自强"
];
function SYNC_sloganIdx(){
  const n=new Date(),day=Math.floor(n.getTime()/86400000);
  const base=((day%SYNC_SLOZENS.length)+SYNC_SLOZENS.length)%SYNC_SLOZENS.length;
  const off=LS("g16_sync_slogan_off",null);
  return (off!=null&&off>=0&&off<SYNC_SLOZENS.length)?off:base;
}
/* 学科简称：取学科名首字即可（语文→语 数学→数 … 地理→地），无需映射表。
   ⚠️ 不能写字面「地理」变量：8班构建 apply_class_tokens 会把「地理」全局替换为「生物」，用 \u5730\u7406 转义绕过。 */
function SYNC_subShort(s){return String(s||"").slice(0,1);}
/* 周末全天课表：当天全部课按时间顺序写出（不去重），分「早读/上午/下午/晚自习」四段用 * 隔开。
   午休不计；班会取首字「班」；学科取首字（语/数/英/物/化/生/地…）。
   例：16班周六「周六 英语*英物数*语物地地」、周日「周日 班语英*化化数数数」。 */
function SYNC_weekendText(wk){
  const w=(typeof weData==="function")?weData():null;
  if(!w||!w.days||!w.days.length)return `${wk} 自主学习`;
  /* 按 wk 取对应那天（周六取周六、周日取周日）；同 label 多天时优先今天，否则取最近一次。
     不能用 todayStr() 全局先匹配：今天是周六时传 wk='周日' 会错取周六课。 */
  const t=todayStr(),same=w.days.filter(x=>x.label===wk);
  let d=same.find(x=>x.date===t)||same[same.length-1];
  if(!d)return `${wk} 自主学习`;
  const seg={early:[],am:[],pm:[],evening:[]};
  (d.rows||[]).forEach(r=>{
    if(!r.subj||r.kind==="rest"||r.s==null)return;
    /* 12:00(720分)为上午/下午分界：第3节580-700属上午，午休725，第5节780属下午 */
    const k=r.kind==="early"?"early":r.kind==="evening"?"evening":(r.s<720?"am":"pm");
    seg[k].push(SYNC_subShort(r.subj));   /* 班会 → 首字「班」；学科 → 首字 */
  });
  const parts=[seg.early,seg.am,seg.pm,seg.evening].map(a=>a.join("")).filter(Boolean);
  return parts.length?`${wk} ${parts.join("*")}`:`${wk} 自主学习`;
}
function SYNC_autoText(){
  const wt=(typeof weToday==="function")?weToday():null;
  if(wt)return SYNC_weekendText(wt.label);   /* 元旦等假期三天都按当天课表出串，不只限周六/周日 */
  const wk=["周日","周一","周二","周三","周四","周五","周六"][new Date().getDay()];
  if(wk==="周六"||wk==="周日")return SYNC_weekendText(wk);
  return SYNC_SLOZENS[SYNC_sloganIdx()]||"";
}
/* 手动「换一条」标语：把偏移+1 存本机，工作日自动档即时切换 */
function SYNC_nextSlogen(){
  const cur=SYNC_sloganIdx(),next=(cur+1)%SYNC_SLOZENS.length;
  LSset("g16_sync_slogan_off",next);
  const ta=document.getElementById("syncT");if(ta)ta.value=SYNC_SLOZENS[next];
  toast("换一条："+SYNC_SLOZENS[next]);
}
function SYNC_setMode(m){LSset("g16_sync_mode",m);refresh();toast(m==="auto"?"🗓 已切到自动填 · 周末课表/工作日标语":"✍️ 已切回手动标语 · 原内容保留");}
function SYNC_onTA(v){if(LS("g16_sync_mode","manual")!=="auto")LSset("g16_sync_t",v);} /* 仅手动模式落盘，自动模式不覆盖手写标语 */
/* 每分钟刷新留言框：仅自动模式、点名页、文案变化时才写，避免打断手动操作 */
function SYNC_autoTick(){
  if(LS("g16_sync_mode","manual")!=="auto"||CUR!=="roll")return;
  const ta=document.getElementById("syncT");if(!ta)return;
  const txt=SYNC_autoText();if(ta.value!==txt)ta.value=txt;
}
function SYNC_autoconn(){if(LS("g16_sync_auto","1")==="0"){SYNC_refreshStatus();return;}var urlEl=document.getElementById("syncUrl");var url=urlEl?urlEl.value.trim():"";if(!url)url=LS("g16_sync_url","");if(!url){SYNC_refreshStatus();return;}if(SYNC_conns.length>0){SYNC_refreshStatus();return;}SYNC_connect(url);}
function SYNC_tap(){if(LS("g16_sync_auto","1")==="0")return;if(!document.getElementById("syncUrl"))return;if(!SYNC_token){if(document.getElementById("syncUrl").value.trim()){SYNC_publishOnReady=true;SYNC_connect();}return;}if(!SYNC_anyReady()){SYNC_publishOnReady=true;return;}
  SYNC_publish(SYNC_rollPayload());}
function rollTap(n){const R=LS("g16_roll",{});const m=R[ROLL_DATE]||{};const cur=m[n]||"到";m[n]=(cur==="请")?"到":"请";R[ROLL_DATE]=m;LSset("g16_roll",R);refresh();SYNC_tap();}
async function rollResetDay(){if(!await cfmWait("清空 "+ROLL_DATE+" 当日点名？"))return;const R=LS("g16_roll",{});delete R[ROLL_DATE];LSset("g16_roll",R);refresh();
  // 重置当日：把"无请假"的空格推送到看板（沿用当前班次标语与应到人数），避免看板残留旧请假名单
  if(LS("g16_sync_auto","1")!=="0"&&SYNC_token){var ok=SYNC_publish(SYNC_rollPayload());toast(ok?"已重置并同步到看板（无请假）":"已重置，看板未连接未同步");}}

/* ---------- 作业统计 ---------- */
function vHomework(){
  let HW=LS("g16_hw",[]);
  const isPraise=HW_MODE==="praise", isCritic=HW_MODE==="critic";
  const _partOn=!!(HW_AUD&&HW_AUD.length);
  const _weakOn=HW_AUD_WEAK;
  const _selSet=new Set(HW_AUD||[]);
  let h=`<div class="card"><h3>📝 作业登记</h3>    <div class="toolbar">
      <input class="sel" id="hwDate" type="date" value="${todayStr()}">
      <select class="sel" id="hwSub">${["语文","数学","英语","物理","化学","地理","其他"].map(s=>`<option>${s}</option>`).join("")}</select>
      <input class="sel" id="hwContent" placeholder="作业内容，如：练习册P35-37" style="flex:2;min-width:170px">
      <button class="sel" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700;cursor:pointer;min-height:46px" onclick="hwAdd()">＋ 添加作业</button>
    </div>
    <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap">
      <span style="font-size:12px;color:var(--c1);font-weight:800;background:rgba(30,58,138,.08);padding:3px 10px;border-radius:999px;white-space:nowrap">面向</span>
      <div class="seg"><button id="audAll" class="${(!_partOn&&!_weakOn)?'seg-on':''}" onclick="hwAudMode('all')">全班</button><button id="audPart" class="${(_partOn&&!_weakOn)?'seg-on':''}" onclick="hwAudMode('part')">部分同学</button><button id="audWeak" class="${_weakOn?'seg-on':''}" onclick="hwAudWeak()">薄弱</button></div>
      <span id="audCnt" style="font-size:12.5px;color:var(--c1);font-weight:700">${_partOn?('已选 '+HW_AUD.length+' 人'):''}</span>
    </div>
    <div id="audPicker" style="display:${_partOn?'block':'none'};margin-top:8px">
      <div class="note">点击学生加入 / 移出本作业（蓝色=已选）。也可点「薄弱」：按上方科目自动选该科薄弱生（选「其他」则选重点关注名单）。不选则默认面向全班。</div>
      <div class="hw-grid" id="audGrid">${roster().map(n=>`<span class="hw-chip ${_selSet.has(n)?'aud-on':''}" onclick="hwAudToggle('${n}')">${n}</span>`).join('')}</div>
    </div></div>`;
  h+=`<div class="card"><h3>👆 点击学生做什么</h3>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="bigbtn" style="${(!isPraise&&!isCritic)?'background:var(--c1);color:#fff;border-color:var(--c1)':''}" onclick="setHWMode('normal')">✅ 记交作业</button>
      <button class="bigbtn" style="${isPraise?'background:#2e7d32;color:#fff;border-color:#2e7d32':'color:#2e7d32;border-color:#a5d6a7'}" onclick="setHWMode('praise')">👍 表扬+2</button>
      <button class="bigbtn" style="${isCritic?'background:#c62828;color:#fff;border-color:#c62828':'color:#c62828;border-color:#ef9a9a'}" onclick="setHWMode('critic')">👎 批评−2</button>
    </div>
    <div class="note" style="margin-top:8px">${isPraise?"当前【表扬】：点学生姓名即 +2 分，计入积分·表扬。":isCritic?"当前【批评】：点学生姓名即 −2 分，计入积分·批评。":"当前【记作业】：点学生姓名切换已交 / 未交（绿色=已交，仅变色不加符号）。要改表扬批评分值请到「积分」页。"}</div></div>`;
  /* 搜索 + 分组工具条：姓名/全拼/首字母实时过滤；分组把未交排前面。局部更新，不整页重建 */
  h+=`<div class="card hw-tools"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
    <input id="hwSearch" class="sel" type="search" placeholder="🔍 搜姓名/拼音/首字母，如 ybr / yuan" value="${HW_SEARCH.replace(/"/g,'&quot;')}" style="flex:1;min-width:180px" oninput="hwOnSearch(this.value)">
    <button class="bigbtn" id="hwSortBtn" style="flex:0;min-width:118px;background:${HW_SORT==='undone'?'#eef2ff':'#fff'};border-color:${HW_SORT==='undone'?'var(--c1)':'#e2e8f0'};color:${HW_SORT==='undone'?'var(--c1)':'var(--mut)'};font-size:13px" onclick="hwCycleSort()" title="点击切换排序">${{undone:'📊 未交优先',pinyin:'🔤 拼音序',seat:'▦ 座位序'}[HW_SORT]}</button>
    <button class="bigbtn" style="flex:0;min-width:132px;background:#fff;color:var(--c1);border-color:var(--c1);font-size:13px" onclick="hwCopyTodayUndone()">📋 复制今日未交</button>
  </div><div class="note" style="margin-top:7px">搜索支持中文、全拼、首字母（如 <b>袁邦润</b> → <b>ybr</b> / <b>yuanbangrun</b>）。点右侧按钮循环切换排序：<b>未交优先</b> → <b>拼音序</b> → <b>座位序</b>。每条记录下方直接显示本条的表扬/批评/扣分情况。</div></div>`;
  if(!HW.length) h+=`<div class="empty">暂无作业记录，先添加一条。</div>`;
  HW.slice().reverse().forEach(it=>{
    const aud=audList(it);
    const total=aud.length, sub=(it.done||[]).filter(n=>aud.includes(n)).length;
    const collapsed=HW_COLLAPSED.has(it.id);
    const allDone=sub===total&&total;
    h+=`<div class="card hw-rec${collapsed?' collapsed':''}" data-id="${it.id}" style="padding:13px">
      <div class="hw-rec-head" onclick="hwToggleCollapse(${it.id})">
        <div class="hw-rec-title"><b>${esc(it.date)}</b> · ${esc(it.subject)} · ${esc(it.content)||"(无内容)"}</div>
        <div class="hw-rec-meta">
          <span class="hw-rec-count ${allDone?'done':''}">${sub}/${total}</span>
          <span class="hw-chev ${collapsed?'':'open'}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>
        </div>
      </div>
      ${it.audience&&it.audience.length?`<div class="hw-rec-aud">面向 ${it.audience.length} 人</div>`:''}
      <div class="hw-rec-body" style="${collapsed?'display:none':''}">${hwRecBodyHTML(it)}</div>
    </div>`;
  });
  return h;
}
/* 作业面向名单：null/空=全班；否则取指定的部分同学 */
function audList(it){return (it.audience&&it.audience.length)?it.audience:roster();}
/* 作业「面向」分段切换 */
function hwAudMode(m){
  HW_AUD_WEAK=false;
  const all=document.getElementById('audAll'),part=document.getElementById('audPart'),wk=document.getElementById('audWeak'),pk=document.getElementById('audPicker');
  if(wk)wk.classList.remove('seg-on');
  if(m==='all'){if(all)all.classList.add('seg-on');if(part)part.classList.remove('seg-on');if(pk)pk.style.display='none';HW_AUD=null;renderAudGrid();}
  else{if(all)all.classList.remove('seg-on');if(part)part.classList.add('seg-on');if(pk)pk.style.display='block';renderAudGrid();}
}
/* 薄弱学生名单：联动上方科目——具体学科取其班内后1/4；「其他」取重点关注（≥2科后1/4） */
function weakAudList(sub){
  const base=stu();
  if(sub&&sub!=='其他') return base.filter(s=>(s.w||[]).includes(sub)).map(s=>s.n);
  return base.filter(s=>(s.w||[]).length>=2).map(s=>s.n);
}
/* 作业「面向」→ 薄弱：按科目自动勾选薄弱学生，仍可手动增删 */
function hwAudWeak(){
  const sel=document.getElementById('hwSub');
  const sub=sel?sel.value:'其他';
  const list=weakAudList(sub);
  HW_AUD=list.slice();
  HW_AUD_WEAK=true;
  const all=document.getElementById('audAll'),part=document.getElementById('audPart'),wk=document.getElementById('audWeak'),pk=document.getElementById('audPicker');
  if(all)all.classList.remove('seg-on');
  if(part)part.classList.remove('seg-on');
  if(wk)wk.classList.add('seg-on');
  if(pk)pk.style.display='block';
  renderAudGrid();
  const c=document.getElementById('audCnt');if(c)c.textContent=(sub&&sub!=='其他')?('🎯 '+sub+' 薄弱 '+list.length+' 人'):('🎯 重点关注 '+list.length+' 人');
  toast(list.length?('🎯 已选 '+((sub&&sub!=='其他')?sub+' 薄弱 ':'重点关注 ')+list.length+' 人'):'该范围暂无薄弱学生，可手动添加');
}
function hwAudToggle(n){HW_AUD=HW_AUD||[];const i=HW_AUD.indexOf(n);if(i>=0)HW_AUD.splice(i,1);else HW_AUD.push(n);renderAudGrid();}
function renderAudGrid(){
  const b=document.getElementById('audGrid');if(!b)return;
  const sel=new Set(HW_AUD||[]);
  b.innerHTML=roster().map(n=>`<span class="hw-chip ${sel.has(n)?'aud-on':''}" onclick="hwAudToggle('${n}')">${n}</span>`).join('');
  const c=document.getElementById('audCnt');if(c)c.textContent=(HW_AUD&&HW_AUD.length)?('已选 '+HW_AUD.length+' 人'):'';
}
/* 导出某一次作业的记录（仅该次：名单 + 已交/未交） */
/* 一键生成家长群通报文字：单条作业未交名单 / 今日全部作业未交汇总 */
function hwUndoneText(id){
  const HW=LS("g16_hw",[]),it=HW.find(x=>x.id===id);if(!it)return '';
  const aud=audList(it),done=new Set(it.done||[]),un=aud.filter(n=>!done.has(n));
  return [`【${DATA.meta.cls} · 作业未交通报】`,`${it.date} ${it.subject}：${it.content||"(无内容)"}`,
    `未交 ${un.length} 人：${un.join("、")||"无"}`,`（面向 ${aud.length} 人 · 已交 ${aud.length-un.length} 人）`].join("\n");
}
function hwCopyUndone(id){const t=hwUndoneText(id);if(t)copyToClipboard(t,"✅ 未交名单已复制，可直接发家长群");}
function hwCopyTodayUndone(){
  const d=todayStr(),HW=LS("g16_hw",[]).filter(x=>x.date===d),lines=[],allUn=new Set();
  HW.forEach(it=>{
    const aud=audList(it),done=new Set(it.done||[]),un=aud.filter(n=>!done.has(n));
    if(!un.length)return;
    un.forEach(n=>allUn.add(n));
    lines.push(`${it.subject}（${it.content||"无内容"}）未交 ${un.length} 人：${un.join("、")}`);
  });
  if(!lines.length){cfmNotice("今天暂无未交记录 ✅");return;}
  copyToClipboard([`【${DATA.meta.cls} · ${d} 作业未交汇总】`,...lines,`合计未交 ${allUn.size} 人：${[...allUn].join("、")}`].join("\n"),
    "✅ 今日未交汇总已复制，可直接发家长群");
}
function hwExport(id){
  const HW=LS("g16_hw",[]);const it=HW.find(x=>x.id===id);if(!it)return;
  const aud=audList(it),done=new Set(it.done||[]);
  const rows=[["作业记录导出"],["日期",it.date],["科目",it.subject],["内容",it.content||""],["面向",(it.audience&&it.audience.length)?(it.audience.length+" 人"):("全班 "+aud.length+" 人")],["已交",aud.filter(n=>done.has(n)).length+" / "+aud.length],[""]];
  rows.push(["学生姓名","状态"]);
  aud.forEach(n=>rows.push([n,done.has(n)?"已交":"未交"]));
  xlsxDownload(`作业_${it.date}_${it.subject}.xlsx`,[{name:"作业记录",rows}]);
  toast("📤 该次作业记录已导出");
}
async function hwDel(id){if(!await cfmWait("确定删除该作业记录？"))return;LSset("g16_hw",LS("g16_hw",[]).filter(x=>x.id!==id));refresh();}
function hwAdd(){const date=document.getElementById("hwDate").value||todayStr();const subject=document.getElementById("hwSub").value;const content=document.getElementById("hwContent").value.trim();if(!content){cfmNotice("请填写作业内容");return;}const partMode=document.getElementById("audPart")&&document.getElementById("audPart").classList.contains("seg-on");const weakMode=HW_AUD_WEAK;const audience=((partMode||weakMode)&&HW_AUD&&HW_AUD.length)?HW_AUD.slice():null;const HW=LS("g16_hw",[]);HW.push({id:Date.now()+Math.floor(Math.random()*1e6),date,subject,content,due:"",done:[],audience});HW_AUD=null;HW_AUD_WEAK=false;LSset("g16_hw",HW);toast(audience?("📝 作业已添加 · 面向 "+audience.length+" 人"):"📝 作业已添加");refresh();}
/* 记交作业：局部更新单条，不整页重建（消除抖动） */
function hwToggleLocal(id,name){
  const HW=LS("g16_hw",[]), it=HW.find(x=>x.id===id);if(!it)return;
  it.done=it.done||[];
  const prev=(it.done||[]).slice();   // 先存快照（改之前）
  const i=it.done.indexOf(name);if(i>=0)it.done.splice(i,1);else it.done.push(name);
  LSset("g16_hw",HW);
  HW_UNDO={id,prevDone:prev,label:(i>=0?"已将 "+name+" 标为未交":"已将 "+name+" 标为已交")};
  hwRepaint(id);
}
/* 全部已交 / 全部未交：先确认显示当前进度，执行后卡片内出现撤销条（toast 已关闭，不能靠提示） */
async function hwAllDone(id){
  const HW=LS("g16_hw",[]), it=HW.find(x=>x.id===id);if(!it)return;
  const aud=audList(it), prev=(it.done||[]).slice(), sub=aud.filter(n=>prev.includes(n)).length;
  if(prev.length===aud.length)return;
  if(!await cfmWait(`「${it.date} ${it.subject}」当前已交 ${sub}/${aud.length}，还有 ${aud.length-sub} 人未交。\n确定把全部 ${aud.length} 人都标记为已交？`))return;
  it.done=aud.slice();LSset("g16_hw",HW);
  HW_UNDO={id,prevDone:prev,label:`全部已交（原 ${sub}/${aud.length}）`};
  hwRepaint(id);
}
async function hwClear(id){
  const HW=LS("g16_hw",[]), it=HW.find(x=>x.id===id);if(!it)return;
  const aud=audList(it), prev=(it.done||[]).slice(), sub=aud.filter(n=>prev.includes(n)).length;
  if(!prev.length)return;
  if(!await cfmWait(`「${it.date} ${it.subject}」当前已交 ${sub}/${aud.length}。\n确定清空，把全部 ${aud.length} 人都标记为未交？`))return;
  it.done=[];LSset("g16_hw",HW);
  HW_UNDO={id,prevDone:prev,label:`全部未交（原 ${sub}/${aud.length}）`};
  hwRepaint(id);
}
/* 撤销上一步批量/单项操作（卡片内按钮直接触发） */
function hwUndo(id){
  if(!HW_UNDO||HW_UNDO.id!==id)return;
  const HW=LS("g16_hw",[]), it=HW.find(x=>x.id===id);if(!it)return;
  it.done=HW_UNDO.prevDone.slice();LSset("g16_hw",HW);
  HW_UNDO=null;hwRepaint(id);
}
/* 搜索框：局部刷新所有记录卡片的 body，不重建整页、不打断中文输入 */
function hwOnSearch(v){
  HW_SEARCH=v;
  document.querySelectorAll(".hw-rec").forEach(c=>{
    const HW=LS("g16_hw",[]), it=HW.find(x=>x.id==c.dataset.id);
    const body=c.querySelector(".hw-rec-body");
    if(it&&body)body.innerHTML=hwRecBodyHTML(it);
  });
  const c=document.getElementById("hwSearch");if(c)c.value=v;
}
/* 排序三态循环：未交优先 → 拼音序 → 座位序 → …；局部重渲染本页卡片，不整页刷新 */
function hwCycleSort(){
  HW_SORT=HW_SORT==="undone"?"pinyin":HW_SORT==="pinyin"?"seat":"undone";
  const b=document.getElementById("hwSortBtn");
  if(b){b.textContent=({undone:"📊 未交优先",pinyin:"🔤 拼音序",seat:"▦ 座位序"})[HW_SORT];
    b.style.background=HW_SORT==="undone"?"#eef2ff":"#fff";
    b.style.color=HW_SORT==="undone"?"var(--c1)":"var(--mut)";
    b.style.borderColor=HW_SORT==="undone"?"var(--c1)":"#e2e8f0";}
  document.querySelectorAll(".hw-rec").forEach(c=>{
    const it=LS("g16_hw",[]).find(x=>x.id==c.dataset.id);
    const body=c.querySelector(".hw-rec-body");
    if(it&&body)body.innerHTML=hwRecBodyHTML(it);
  });
}
function setHWMode(m){HW_MODE=(HW_MODE===m)?"normal":m;refresh();}
function ptPush(name,delta,source,reason,hwId){const PT=LS("g16_pt",[]);PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name,delta,reason,source,hwId:hwId||null});LSset("g16_pt",PT);}
/* 快捷表扬/批评：点姓名旁按钮 → 输入事由 → 记入积分（关联本条作业 hwId），局部反馈不整页重建 */
async function hwQuickPraise(id,name){
  const reason=await cfmPrompt({title:'👍 表扬 '+name,msg:'请输入事由（如：作业工整、主动帮同学讲题）',input:"作业表现优秀",ok:'记一笔'});
  if(reason===null)return;
  ptPush(name,2,"praise",reason.trim()||"作业表扬",id);
  hwRepaint(id);hwFlash(name,"👍 +2");
}
async function hwQuickCritic(id,name){
  const reason=await cfmPrompt({title:'👎 批评 '+name,msg:'请输入事由（如：作业未交、抄袭、敷衍）',input:"作业未交",ok:'记一笔'});
  if(reason===null)return;
  ptPush(name,-2,"critic",reason.trim()||"作业批评",id);
  hwRepaint(id);hwFlash(name,"👎 −2");
}
/* 删除本条作业下的单条情况记录 */
function hwDelSit(ptId,hwId){
  PT_markDel(ptId);
  LSset("g16_pt",LS("g16_pt",[]).filter(e=>e.id!==ptId));
  hwRepaint(hwId);
}
/* 操作瞬时反馈：给对应 chip 闪一下边框（toast 已关闭，用 DOM 反馈） */
function hwFlash(name,txt){
  const els=[...document.querySelectorAll(".hw-chip")].filter(e=>e.textContent.trim()===name);
  els.forEach(e=>{e.style.outline="2px solid #f59e0b";setTimeout(()=>e.style.outline="",700);});
}
/* 情况记录只有一个来源：积分流水 g16_pt 里 hwId===本条作业id。摘要在导出时也会带上（见 exportPoints / hwExport）。 */
function hwPraise(id,name){ptPush(name,2,"praise","作业表扬",id);hwRepaint(id);hwFlash(name,"👍 +2");}
function hwCritic(id,name){ptPush(name,-2,"critic","作业批评",id);hwRepaint(id);hwFlash(name,"👎 −2");}
function toast(msg){/* 按用户要求：全部提示语已关闭，toast 置为空操作（调用处保留，避免误删破坏逻辑） */}
/* 通用确认弹层：替代在手机 WebView 里易被拦截的原生 confirm。
   cfmAsk({title,msg,ok,cancel,icon,blue},onOk) —— 点确定执行 onOk，点取消/遮罩关闭。 */
let _cfmOnOk=null,_cfmOnCancel=null;
function cfmAsk(opt,onOk,onCancel){
  const m=document.getElementById('cfmMask');if(!m){if(typeof onCancel==='function')onCancel();return;}
  document.getElementById('cfmIc').textContent=opt.icon||'⚠️';
  document.getElementById('cfmTt').textContent=opt.title||'请确认';
  document.getElementById('cfmMsg').textContent=opt.msg||'';
  const ok=document.getElementById('cfmOk');
  ok.textContent=opt.ok||'确定';
  ok.className='cfm-btn pri'+(opt.blue?' blue':'');
  const cancel=document.getElementById('cfmCancel');
  if(cancel){cancel.textContent=opt.cancel||'取消';cancel.style.display=opt.onlyOk?'none':'';}
  const inp=document.getElementById('cfmInput');
  if(inp){
    if(opt.input!==undefined){inp.style.display='block';inp.value=opt.input||'';inp.placeholder=opt.ph||'';}
    else{inp.style.display='none';inp.value='';}
  }
  _cfmOnOk=typeof onOk==='function'?onOk:null;
  _cfmOnCancel=typeof onCancel==='function'?onCancel:null;
  m.classList.add('show');
  if(opt.input!==undefined&&inp)setTimeout(()=>{try{inp.focus();if(inp.select)inp.select();}catch(e){}},80);
}
function cfmClose(){const fn=_cfmOnCancel;const m=document.getElementById('cfmMask');if(m)m.classList.remove('show');const inp=document.getElementById('cfmInput');if(inp)inp.style.display='none';_cfmOnOk=null;_cfmOnCancel=null;if(fn)try{fn();}catch(e){}}
function cfmConfirm(){const fn=_cfmOnOk;const inp=document.getElementById('cfmInput');const val=(inp&&inp.style.display!=='none')?inp.value:undefined;_cfmOnOk=null;_cfmOnCancel=null;const m=document.getElementById('cfmMask');if(m)m.classList.remove('show');if(inp)inp.style.display='none';if(fn)fn(val);}
/* 等待式确认：await cfmWait(msg) → true=确定 / false=取消（遮罩、ESC、取消键都算取消）。
   用法：async function f(){ if(!await cfmWait('确定删除？'))return; ... } */
function cfmWait(opt){
  if(!document.getElementById('cfmMask'))return Promise.resolve(false);
  return new Promise(res=>cfmAsk(typeof opt==='string'?{msg:opt}:opt,()=>res(true),()=>res(false)));
}
/* 等待式输入：await cfmPrompt({title,msg,input,ph,ok}) → 字符串=确定 / null=取消。替代原生 prompt。 */
function cfmPrompt(opt){
  if(!document.getElementById('cfmMask'))return Promise.resolve(null);
  const o=typeof opt==='string'?{msg:opt}:Object.assign({},opt);
  if(o.input===undefined)o.input='';
  return new Promise(res=>cfmAsk(o,v=>res(v==null?null:v),()=>res(null)));
}
/* 单按钮提示：cfmNotice(msg) 只显示「知道了」，替代原生 alert（不阻塞、不需 await）。 */
function cfmNotice(msg,opt){
  const base=typeof msg==='string'?{msg:msg}:msg;
  cfmAsk(Object.assign({icon:'ℹ️',title:'提示',ok:'知道了',blue:true,onlyOk:true},base||{}),null,null);
}
/* 静态节点，直接绑定一次（不随 main 重建） */
document.addEventListener('DOMContentLoaded',()=>{
  const ok=document.getElementById('cfmOk'),cancel=document.getElementById('cfmCancel'),mask=document.getElementById('cfmMask');
  if(ok)ok.addEventListener('click',cfmConfirm);
  if(cancel)cancel.addEventListener('click',cfmClose);
  if(mask)mask.addEventListener('click',e=>{if(e.target===mask)cfmClose();});
  const inp=document.getElementById('cfmInput');
  if(inp)inp.addEventListener('keydown',e=>{   /* 回车/手机软键盘「确定」直接提交；IME 组词中不拦截 */
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();cfmConfirm();}
  });
});

/* 发布到云端专属可见反馈：与全局 toast 无关（全局 toast 已按需求关闭）。
   用于「发布座位/课表/作息」的警示确认后的结果回显，确保点完有明确反应。 */
function pubToast(msg, ok){
  let el=document.getElementById("pubToast");
  if(!el){
    el=document.createElement("div");
    el.id="pubToast";
    el.style.cssText="position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:99999;max-width:86vw;padding:13px 20px;border-radius:14px;font-size:15px;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,.28);color:#fff;background:#222;text-align:center;line-height:1.45;transition:opacity .25s;pointer-events:none;letter-spacing:.2px;";
    document.body.appendChild(el);
  }
  el.textContent=msg;
  el.style.background = (ok===false) ? "#d8392f" : (ok===true ? "#1f9d57" : "#222");
  el.style.opacity="1";
  clearTimeout(el._t);
  el._t=setTimeout(function(){ el.style.opacity="0"; }, ok===undefined ? 1500 : 3000);
}
async function hwPenalty(id){
  const HW=LS("g16_hw",[]);const it=HW.find(x=>x.id===id);if(!it)return;
  const done=new Set(it.done||[]);
  const undone=audList(it).filter(n=>!done.has(n));  /* 与页面显示的「未交N人」同源：只扣面向名单的人，部分同学作业不再误扣全班 */
  if(!undone.length){cfmNotice("全部已交，无需扣分");return;}
  const def=it.penalty||-2;
  const penStr=await cfmPrompt({title:'作业未交扣分',msg:`「${it.date} ${it.subject}」未交 ${undone.length} 人。每人扣几分？（负数，如 -2）`,input:String(def),ok:'确认扣分'});
  if(penStr===null)return;
  const pen=parseInt(penStr,10);
  if(isNaN(pen))return;
  let PT=LS("g16_pt",[]).filter(e=>!(e.source==="hw"&&e.hwId===id));
  undone.forEach(n=>PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name:n,delta:pen,reason:`${it.date} ${it.subject}作业未交`,source:"hw",hwId:id}));
  LSset("g16_pt",PT);
  it.penalty=pen;LSset("g16_hw",HW);refresh();
}
/* 导出全部 5 类本地数据为 Excel（多 sheet，人读友好，可直接打印/发给年级） */
function exportExcel(){
  const names=roster();
  const HW=LS("g16_hw",[]), PT=LS("g16_pt",[]), ROLL=LS("g16_roll",{}), PY=LS("g16_py",{}), CH=LS("g16_chat",[]), REC=LS("g16_recite",[]);
  const lab2=t=>t==="peiyou"?"培优":"补差";
  const hwRows=[["日期","科目","作业内容","应交","已交","未交","已交名单","未交名单","未交扣分"]];
  HW.forEach(it=>{const aud=audList(it),done=new Set(it.done||[]),total=aud.length,undone=aud.filter(n=>!done.has(n));
    hwRows.push([it.date,it.subject,it.content||"",total,aud.filter(n=>done.has(n)).length,undone.length,aud.filter(n=>done.has(n)).join("、"),undone.join("、"),it.penalty||""]);});
  const ptRows=[["姓名","分值(+/-)","事由","来源"]];
  PT.forEach(e=>ptRows.push([e.name,e.delta,e.reason||"",SRC[e.source]||e.source]));
  const bal={};names.forEach(n=>bal[n]=0);PT.forEach(e=>{if(bal[e.name]!=null)bal[e.name]+=e.delta;});
  const ptSum=[["姓名","当前积分"]];Object.entries(bal).sort((a,b)=>b[1]-a[1]).forEach(([n,v])=>ptSum.push([n,v]));
  const rollRows=[["日期","姓名","状态"]];
  Object.keys(ROLL).sort().forEach(d=>{const m=ROLL[d];names.forEach(n=>{if(m[n])rollRows.push([d,n,ST[m[n]]?ST[m[n]].s:m[n]]);});});
  const pyRows=[["姓名","培优次数","补差次数","分学科明细","备注","辅导记录"]];
  names.forEach(n=>{const P=PY[n]||{peiyou:0,bucha:0,note:"",log:[]};const log=(P.log||[]).map(e=>`${e.t} ${lab2(e.type)} [${pySubOf(e)}]`).join(" | ");
    const m={};(P.log||[]).forEach(e=>{const k=pySubOf(e);m[k]=(m[k]||0)+1;});
    const dist=PY_SUBS.filter(k=>m[k]).map(k=>`${k} ${m[k]}次`).join("、");
    pyRows.push([n,P.peiyou||0,P.bucha||0,dist,P.note||"",log]);});
  const pyFlowRows=[["日期","姓名","类型","学科","备注"]];
  Object.entries(PY).forEach(([n,o])=>(o.log||[]).forEach(e=>pyFlowRows.push([e.t||"",n,lab2(e.type),pySubOf(e),o.note||""])));
  const pySubRows=[["学科","培优","补差","合计","涉及人数"]],pySum=pySummary(PY);
  PY_SUBS.forEach(k=>{const d=pySum[k];pySubRows.push([k,d.peiyou,d.bucha,d.tot,d.stu.size]);});
  const chatRows=[["日期","姓名","类型","内容","是否需回访"]];
  CH.forEach(c=>chatRows.push([c.date,c.name,c.type,c.text||"",c.follow?"是":""]));
  const discRows=[["日期","姓名","类型","处理","描述"]];
  LS("g16_disc",[]).forEach(d=>discRows.push([d.date,d.name,d.type,d.deal||"",d.desc||""]));
  const recRows=[["日期","科目","抽背内容","应交","已背","未背","已背名单","未背名单"]];
  REC.forEach(it=>{const aud=recAudList(it),done=new Set(it.done||[]),undone=aud.filter(n=>!done.has(n));recRows.push([it.date,it.subject,it.content||"",aud.length,aud.filter(n=>done.has(n)).length,undone.length,aud.filter(n=>done.has(n)).join("、"),undone.join("、")]);});
  const fT=t=>{if(!t)return"";const d=new Date(t),p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;};
  const memoRows=[["时间","内容"]]; LS("g16_memo",[]).forEach(m=>memoRows.push([fT(m.time),m.text||""]));
  const todoRows=[["内容","状态"]]; LS("g16_todo",[]).forEach(t=>todoRows.push([t.text||"",t.done?"已完成":"未完成"]));
  xlsxDownload(`高三16班_班级数据_${todayStr()}.xlsx`,[
    {name:"作业记录",rows:hwRows},{name:"积分明细",rows:ptRows},{name:"积分汇总",rows:ptSum},
    {name:"点名记录",rows:rollRows},{name:"培优补差",rows:pyRows},{name:"谈心记录",rows:chatRows},{name:"违纪记录",rows:discRows},{name:"抽背记录",rows:recRows},
    {name:"备忘录",rows:memoRows},{name:"待办",rows:todoRows},
    {name:"辅导流水",rows:pyFlowRows},{name:"学科汇总",rows:pySubRows}
  ]);
  toast("📊 Excel 已导出（12 个工作表）");
}
/* ---------- 各模块「只导出自己」的导出函数（替代整备式 exportExcel） ---------- */
function exportRoll(){const names=rollRoster(),ROLL=LS("g16_roll",{});const rows=[["日期","姓名","状态"]];Object.keys(ROLL).sort().forEach(d=>{const m=ROLL[d];names.forEach(n=>{if(m[n])rows.push([d,n,ST[m[n]]?ST[m[n]].s:m[n]]);});});xlsxDownload(`点名记录_${todayStr()}.xlsx`,[{name:"点名记录",rows}]);toast("📊 点名记录已导出");}
function exportPoints(){const names=roster(),PT=LS("g16_pt",[]);const ptRows=[["时间","姓名","分值(+/-)","事由","来源"]];PT.forEach(e=>ptRows.push([ptDateStr(ptTime(e)),e.name,e.delta,e.reason||"",SRC[e.source]||e.source]));const bal={};names.forEach(n=>bal[n]=0);PT.forEach(e=>{if(bal[e.name]!=null)bal[e.name]+=e.delta;});const ptSum=[["姓名","当前积分"]];Object.entries(bal).sort((a,b)=>b[1]-a[1]).forEach(([n,v])=>ptSum.push([n,v]));xlsxDownload(`积分记录_${todayStr()}.xlsx`,[{name:"积分明细",rows:ptRows},{name:"积分汇总",rows:ptSum}]);toast("📊 积分记录已导出");}
function exportChat(){const CH=LS("g16_chat",[]);const rows=[["日期","姓名","类型","内容","是否需回访"]];CH.forEach(c=>rows.push([c.date,c.name,c.type,c.text||"",c.follow?"是":""]));xlsxDownload(`谈心记录_${todayStr()}.xlsx`,[{name:"谈心记录",rows}]);toast("📊 谈心记录已导出");}function exportMemo(){const fT=t=>{if(!t)return"";const d=new Date(t),p=n=>String(n).padStart(2,"0");return `${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;};const rows=[["时间","内容"]];LS("g16_memo",[]).forEach(m=>rows.push([fT(m.time),m.text||""]));xlsxDownload(`备忘录_${todayStr()}.xlsx`,[{name:"备忘录",rows}]);toast("📊 备忘录已导出");}
function exportTodo(){const rows=[["内容","优先级","截止日期","状态"]];LS("g16_todo",[]).forEach(t=>rows.push([t.text||"",PRI_LBL[t.pri||'mid'],t.due||"",t.done?"已完成":"未完成"]));xlsxDownload(`待办_${todayStr()}.xlsx`,[{name:"待办",rows}]);toast("📊 待办已导出");}
function exportRandRoll(){const arr=[...RAND_DRAWN];if(!arr.length){cfmNotice("本轮还没有抽到任何人");return;}const rows=[["序号","姓名"]];arr.forEach((n,i)=>rows.push([i+1,n]));xlsxDownload(`随机点名_本轮名单_${todayStr()}.xlsx`,[{name:"本轮已抽",rows}]);toast("📊 本轮已抽名单已导出");}
function exportTimetable(){const t=getTT();const fmt=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");const rows=[["节次","时间"].concat(t.days)];t.periods.forEach(p=>{const tm=TT_TIMES[p]?fmt(TT_TIMES[p][0]):"";const row=[p,tm];t.days.forEach(d=>{const c=t.grid[d]&&t.grid[d][p];row.push(c&&c.subj?(c.subj+(c.teacher?"("+c.teacher+")":"")):"—");});rows.push(row);});xlsxDownload(`${(CLS||'班级')}_课程表_${todayStr()}.xlsx`,[{name:"课程表",rows}]);pubToast("✅ 课程表已导出 Excel",true);}
/* 导出 JSON 备份（机读，用于换机/恢复，与 Excel 并存） */
/* 导出 JSON 备份：日常业务数据 + 本机偏好/布局（座位含性别、住校生、视角、作息、家长绑定）。
   云端已发布数据(课表/座位/作息)本来可拉取，但本机未发布的改动和偏好只能靠此备份迁移。 */
function exportJsonBackup(){
  const d={_v:3,_cls:CLS||16,_ts:Date.now(),
    hw:LS("g16_hw",[]),pt:LS("g16_pt",[]),roll:LS("g16_roll",{}),py:LS("g16_py",{}),
    chat:LS("g16_chat",[]),disc:LS("g16_disc",[]),recite:LS("g16_recite",[]),
    memo:LS("g16_memo",[]),todo:LS("g16_todo",[]),tt:getTT(),
    seat:LS("g16_seat",null),seatBz:LS("g16_seat_bz",false),seatMirror:LS("g16_seat_mirror",false),
    sched:LS("g16_sched",null),pbind:LS("g16_pbind",null),read:LS("g16_read",{}),
    dutyOv:LS("g16_duty_ov",{}),
    /* 同步状态一并备份：否则恢复后旧 retain 可能复活已删积分/覆盖早读新点名 */
    ptDels:PT_dels(),readClk:RD_clk(),ptRev:PT_REV};
  download(`高三${d._cls}班_数据备份_${todayStr()}.json`,JSON.stringify(d,null,2));pubToast("✅ 数据备份 JSON 已下载",true);
}
/* 导入 JSON 备份：先确认再逐键覆盖，导入后 reload 让启动逻辑重建内存态。
   旧版(_v 缺失/2)备份只含业务数据，按老逻辑导入不报错；字段类型不符直接跳过，防损坏文件把页面写崩。 */
async function importBackup(inp){
  const f=inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=async()=>{try{
    const d=JSON.parse(r.result);
    const TYPES={hw:'array',pt:'array',roll:'object',py:'object',chat:'array',disc:'array',recite:'array',memo:'array',todo:'array',tt:'object',seat:'object',seatBz:'boolean',seatMirror:'boolean',sched:'object',pbind:'object',read:'object',dutyOv:'object',ptDels:'array',readClk:'number',ptRev:'number'};
    const okType=(v,t)=>t==='array'?Array.isArray(v):t==='object'?(v&&typeof v==='object'&&!Array.isArray(v)):typeof v===t;
    const names=[["hw","作业"],["pt","积分"],["roll","点名"],["py","培优"],["chat","谈心"],["disc","违纪"],["recite","抽背"],["memo","备忘录"],["todo","待办"],["tt","课表"],["seat","座位"],["seatBz","住校生标记"],["seatMirror","座位视角"],["sched","作息"],["pbind","家长绑定"],["read","早读之星"],["dutyOv","值日调整"],["ptDels","积分删除记录"],["readClk","早读时钟"],["ptRev","积分同步版本"]].filter(([k])=>d[k]!=null&&okType(d[k],TYPES[k]));
    if(!names.length)throw 0;
    if(!await cfmWait(`用该备份覆盖本机数据？将恢复：${names.map(x=>x[1]).join("、")}。\n当前这些数据会被替换，请先确认已保存现有内容。`)){inp.value="";return;}
    const map={hw:"g16_hw",pt:"g16_pt",roll:"g16_roll",py:"g16_py",chat:"g16_chat",disc:"g16_disc",recite:"g16_recite",memo:"g16_memo",todo:"g16_todo",tt:"g16_tt",seat:"g16_seat",seatBz:"g16_seat_bz",seatMirror:"g16_seat_mirror",sched:"g16_sched",pbind:"g16_pbind",read:"g16_read",dutyOv:"g16_duty_ov",ptDels:"g16_pt_dels",readClk:"g16_read_clk"};
    /* 恢复期间抑制 PT_publish：导入的是本机快照，不自动覆盖其他设备上的实时积分 */
    PT_APPLYING=true;
    try{names.forEach(([k])=>LSset(map[k],d[k]));}
    finally{PT_APPLYING=false;}
    if(d.readClk!=null&&okType(d.readClk,'number'))RD_CLK=Number(d.readClk)||0;
    if(d.ptRev!=null&&okType(d.ptRev,'number'))PT_REV=Number(d.ptRev)||0;
    toast(`📦 已恢复 ${names.length} 类数据`);pubToast("✅ 备份已恢复，即将刷新",true);setTimeout(()=>location.reload(),300);
  }catch(e){cfmNotice("导入失败：文件格式错误");}inp.value="";};
  r.readAsText(f);
}

/* ---------- 数据导入（零依赖：CSV / XLSX / JSON 完整包） ---------- */
function decodeEnt(s){return (s||"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)).replace(/&amp;/g,"&");}
function detectDelim(text){const fl=(text.split(/\r?\n/).find(l=>l.trim()!=="")||"");const cs=[",","\t",";","|"];let best=",",bc=0;cs.forEach(d=>{const c=fl.split(d).length;if(c>bc){bc=c;best=d;}});return best;}
function parseCSV(text){
  text=text.replace(/^﻿/,"");const d=detectDelim(text);
  const rows=[];let row=[],f="",i=0,q=false,n=text.length;
  while(i<n){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i+=2;continue;}q=false;i++;continue;}f+=c;i++;continue;}
    if(c==='"'){q=true;i++;continue;}
    if(c===d){row.push(f);f="";i++;continue;}
    if(c==='\r'){i++;continue;}
    if(c==='\n'){row.push(f);rows.push(row);row=[];f="";i++;continue;}
    f+=c;i++;}
  if(f.length||row.length){row.push(f);rows.push(row);}
  return rows.filter(r=>r.some(x=>(x||"").trim()!==""));
}
/* XLSX：ZIP 解析 + XML 解析 + DecompressionStream 解压（尽力而为，离线可用） */
function u16(b,o){return b[o]|(b[o+1]<<8);}
function u32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
function rdStr(b,o,l){return new TextDecoder("utf-8").decode(b.slice(o,o+l));}
async function inflateRaw(bytes){if(typeof DecompressionStream==="undefined")throw new Error("no-ds");const ds=new DecompressionStream("deflate-raw");const st=new Blob([bytes]).stream().pipeThrough(ds);const buf=await new Response(st).arrayBuffer();return new Uint8Array(buf);}
async function parseXLSX(buf){
  const b=new Uint8Array(buf);
  let eocd=-1;for(let i=b.length-22;i>=0;i--){if(b[i]===0x50&&b[i+1]===0x4b&&b[i+2]===0x05&&b[i+3]===0x06){eocd=i;break;}}
  if(eocd<0)throw new Error("no-eocd");
  const cdOff=(b[eocd+16]|(b[eocd+17]<<8)|(b[eocd+18]<<16)|(b[eocd+19]<<24))>>>0;
  let p=cdOff;const entries=[];
  while(p+4<=b.length&&b[p]===0x50&&b[p+1]===0x4b&&b[p+2]===0x01&&b[p+3]===0x02){
    const method=(b[p+10]|(b[p+11]<<8));
    const compSize=(b[p+20]|(b[p+21]<<8)|(b[p+22]<<16)|(b[p+23]<<24))>>>0;
    const nameLen=(b[p+28]|(b[p+29]<<8));
    const extraLen=(b[p+30]|(b[p+31]<<8));
    const commLen=(b[p+32]|(b[p+33]<<8));
    const lho=(b[p+42]|(b[p+43]<<8)|(b[p+44]<<16)|(b[p+45]<<24))>>>0;
    let name="";for(let k=0;k<nameLen;k++)name+=String.fromCharCode(b[p+46+k]);
    entries.push({name,method,compSize,lho});
    p+=46+nameLen+extraLen+commLen;
  }
  const getFile=async e=>{const lhOff=e.lho;const nl=(b[lhOff+26]|(b[lhOff+27]<<8)),xl=(b[lhOff+28]|(b[lhOff+29]<<8));const ds=lhOff+30+nl+xl;const raw=b.slice(ds,ds+e.compSize);return e.method===0?raw:await inflateRaw(raw);};
  const sharedE=entries.find(e=>/sharedStrings\.xml$/i.test(e.name));
  const sheetE=entries.find(e=>/worksheets\/sheet\d+\.xml$/i.test(e.name));
  if(!sheetE)throw new Error("no-sheet");
  const sheetXml=await (async()=>{const u=await getFile(sheetE);return rdStr(u,0,u.length);})();
  let shared=[];if(sharedE){const su=await getFile(sharedE);shared=parseSharedStrings(rdStr(su,0,su.length));}
  return parseSheetXml(sheetXml,shared);
}
function parseSharedStrings(xml){const out=[];const re=/<si>([\s\S]*?)<\/si>/g;let m;while((m=re.exec(xml))){const inner=m[1];const ts=[...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x=>x[1]);out.push(decodeEnt(ts.join("")));}return out;}
function colIdx(ref){const mm=ref.match(/^[A-Z]+/);if(!mm)return 0;let s=mm[0],n=0;for(const ch of s)n=n*26+(ch.charCodeAt(0)-64);return n-1;}
function parseSheetXml(xml,shared){
  const rowsMap={};const rowRe=/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;let rm;
  while((rm=rowRe.exec(xml))){const r=+rm[1];const rc=rm[2];const cells=[...rc.matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>(.*?)<\/c>)/g)];const arr={};
    cells.forEach(c=>{const ref=c[1],attrs=c[2]||"",inner=c[3]||"",ci=colIdx(ref);let val="";const t=(attrs.match(/t="([^"]+)"/)||[])[1];
      if(t==="s"){const vi=(inner.match(/<v>([\s\S]*?)<\/v>/)||[])[1];if(vi!=null)val=shared[+vi]||"";}
      else if(t==="inlineStr"){val=(inner.match(/<t[^>]*>([\s\S]*?)<\/t>/)||[])[1]||"";}
      else{const v=(inner.match(/<v>([\s\S]*?)<\/v>/)||[])[1];val=v==null?"":v.trim();}
      arr[ci]=decodeEnt(val);});
    const maxC=Object.keys(arr).length?Math.max(...Object.keys(arr).map(Number)):-1;const a=new Array(maxC+1).fill("");for(const k in arr)a[+k]=arr[k];rowsMap[r]=a;}
  const maxR=Object.keys(rowsMap).length?Math.max(...Object.keys(rowsMap).map(Number)):0;const out=[];for(let r=1;r<=maxR;r++)out.push(rowsMap[r]||[]);
  return out.filter(r=>r.some(x=>(x||"").trim()!==""));
}
function importSheetFile(inp){
  const f=inp.files[0];if(!f){return;}
  const isCsv=/\.csv$/i.test(f.name)||f.type==="text/csv";
  const done=rows=>{try{openImportDialog(rows);}catch(e){cfmNotice("解析失败："+e.message);}inp.value="";};
  if(isCsv){const r=new FileReader();r.onload=()=>done(parseCSV(r.result));r.readAsText(f,"utf-8");return;}
  f.arrayBuffer().then(ab=>parseXLSX(ab)).then(done).catch(e=>{cfmNotice("Excel 解析失败（"+e.message+"）。请另存为 CSV（逗号分隔）再导入，或在电脑端由 AI 生成数据包。");inp.value="";});
}
function detectImportMap(header){
  const map={name:null,kao:null,z:null,r:null,l:null,subs:{}};
  header.forEach((h,i)=>{const t=(h||"").trim().toLowerCase();
    if(/姓名|名字|学生/.test(t))map.name=i;
    else if(/考号|学号|准考证|学籍/.test(t))map.kao=i;
    else if(/总分|合计|总评|总成绩/.test(t))map.z=i;
    else if(/班名|班级名次|班排|班内|班序/.test(t))map.r=i;
    else if(/理科|年级名|年级名次|年排/.test(t))map.l=i;
    else{const sub=SUBJ_SCORED.find(s=>t.indexOf(s)>=0);if(sub&&map.subs[sub]==null)map.subs[sub]=i;}});
  return map;
}
function openImportDialog(rows){
  if(!rows||rows.length<2){cfmNotice("未读取到任何成绩行。");return;}
  const header=rows[0].map((x,i)=>({t:(x||"").trim(),i}));
  const map=detectImportMap(rows[0]);
  const modal=document.getElementById("impModal");const body=document.getElementById("impBody");
  const nameOpts=header.map(h=>`<option value="${h.i}" ${map.name===h.i?"selected":""}>${esc(h.t||"列"+(h.i+1))}</option>`).join("");
  const subChips=SUBJ_SCORED.map(sub=>map.subs[sub]!=null?`<span class="ic" style="background:${SCOL[sub]}">${sub} ← ${esc(rows[0][map.subs[sub]]||"")}</span>`:"").filter(Boolean).join("")||'<span class="note">未识别到科目列（请确认表头含「语文/数学…」）</span>';
  body.innerHTML=`<div class="imp-h">📊 成绩表字段确认</div>
    <div class="imp-note">已读取 <b>${rows.length-1}</b> 行成绩。请确认「姓名列」与「本一/本科线」，科目已自动识别如下（按列头匹配）。</div>
    <div class="imp-row"><label>考试名称（将作为一场新考试）</label><input class="sel" id="impName" value="导入-${DATA.meta.examOrder.length+1}场" placeholder="如：第四次监测"></div>
    <div class="imp-row" style="display:flex;gap:10px">
      <div style="flex:1"><label>本一线（分）</label><input class="sel" id="impBen" type="number" value="480"></div>
      <div style="flex:1"><label>本科线（分）</label><input class="sel" id="impBenke" type="number" value="360"></div>
    </div>
    <div class="imp-row"><label>姓名列</label><select class="sel" id="impNameCol">${nameOpts}</select></div>
    <div class="imp-row"><label>自动识别科目</label><div class="imp-chips">${subChips}</div></div>
    <div class="imp-btns">
      <button class="no" onclick="document.getElementById('impModal').classList.remove('show')">取消</button>
      <button class="ok" onclick="confirmImport()">导入并合并</button>
    </div>`;
  window.__impRows=rows;
  modal.classList.add("show");
}
async function confirmImport(){
  const rows=window.__impRows;if(!rows)return;
  const name=document.getElementById("impName").value.trim()||("导入-"+(DATA.meta.examOrder.length+1)+"场");
  /* 重名导入会静默覆盖那一场的全部成绩且不可撤销——必须先确认，给老师反悔机会 */
  if(DATA.exams[name]&&!await cfmWait("已存在名为「"+name+"」的考试。继续导入会覆盖该场全部成绩（不可撤销），确定继续？"))return;
  const ben=parseFloat(document.getElementById("impBen").value),benke=parseFloat(document.getElementById("impBenke").value);
  const nameCol=+document.getElementById("impNameCol").value;
  const map=detectImportMap(rows[0]);map.name=nameCol;
  const exam=buildExamFromRows(rows,map,isFinite(ben)?ben:null,isFinite(benke)?benke:null);
  document.getElementById("impModal").classList.remove("show");
  mergeExam(name,exam);
  toast("📊 已导入："+name);
  go(CUR);
}
function buildExamFromRows(rows,map,ben,benke){
  const rnd=x=>Math.round(x*10)/10;
  const raw=rows.slice(1).map(r=>{const nm=(r[map.name]||"").trim();if(!nm)return null;
    const s={};SUBJ_SCORED.forEach(sub=>{const i=map.subs[sub];const v=i!=null?parseFloat(r[i]):NaN;s[sub]=isNaN(v)?null:v;});
    let z=map.z!=null&&r[map.z]!==""&&r[map.z]!=null?parseFloat(r[map.z]):NaN;
    if(isNaN(z)){let sum=0,has=false;SUBJ_SCORED.forEach(sub=>{if(s[sub]!=null){sum+=s[sub];has=true;}});z=has?sum:null;}
    return {n:nm,k:map.kao!=null?(r[map.kao]||"").trim():"",s,z,r:map.r!=null&&r[map.r]!==""?parseInt(r[map.r]):null,l:map.l!=null&&r[map.l]!==""?parseInt(r[map.l]):null};
  }).filter(Boolean);
  const seen={};const uniq=[];raw.forEach(x=>{if(!seen[x.n]){seen[x.n]=1;uniq.push(x);}});
  const weak=computeWeak(uniq);
  if(uniq.some(x=>x.r==null)){uniq.filter(x=>x.z!=null).sort((a,b)=>b.z-a.z).forEach((x,i)=>{if(x.r==null)x.r=i+1;});uniq.forEach(x=>{if(x.r==null)x.r=999;});}
  uniq.sort((a,b)=>(a.r||999)-(b.r||999));
  const vals=uniq.map(x=>x.z).filter(v=>v!=null);
  const avg=vals.length?rnd(vals.reduce((a,b)=>a+b,0)/vals.length):0;
  const subAvg={};SUBJ_SCORED.forEach(sub=>{const vv=uniq.map(x=>x.s[sub]).filter(v=>v!=null);subAvg[sub]=vv.length?rnd(vv.reduce((a,b)=>a+b,0)/vv.length):0;});
  const byEdge={y:0,u:0,d:0,b:0,n:0,x:0};const subWeak={};SUBJ_SCORED.forEach(s=>subWeak[s]=[]);
  uniq.forEach(x=>{x.e=edgeTag(x.z,ben,benke);byEdge[x.e]=(byEdge[x.e]||0)+1;x.w=weak[x.n]||[];x.p=null;x.m=0;x.l=x.l==null?null:x.l;if(x.w.length)subWeak&&x.w.forEach(s=>{if(subWeak[s]&&!subWeak[s].includes(x.n))subWeak[s].push(x.n);});});
  const subjects=SUBJ_SCORED.map(sub=>{const vv=uniq.filter(x=>x.s[sub]!=null).map(x=>({n:x.n,v:x.s[sub]}));if(!vv.length)return null;vv.sort((a,b)=>b.v-a.v);const full=FULL[sub];const dist={A:0,B:0,C:0,D:0};vv.forEach(o=>{const fr=o.v/full;if(fr>=0.75)dist.A++;else if(fr>=0.6)dist.B++;else if(fr>=0.45)dist.C++;else dist.D++;});return {n:sub,full,avg:subAvg[sub],max:vv[0].v,maxN:vv[0].n,min:vv[vv.length-1].v,minN:vv[vv.length-1].n,weakN:subWeak[sub].length,dist};}).filter(Boolean);
  SUBJ_SCORED.forEach(sub=>{subWeak[sub].sort((a,b)=>(byN(a)?byN(a).r||999:999)-(byN(b)?byN(b).r||999:999));});
  const critUp=uniq.filter(x=>x.e==="u").map(x=>x.n),critDown=uniq.filter(x=>x.e==="d").map(x=>x.n),focus=uniq.filter(x=>(x.w||[]).length>=2).map(x=>x.n);
  /* lineTk/lineBk 必填：diagCritical 依赖 stats.lineTk 算「距本一线差几分」，导入考试若缺此字段整块诊断静默消失（与 build_exam 口径一致） */
  const statsObj={n:uniq.length,avg,avgQ:avg,maxAvg:avg*1.08,benyi:byEdge.y+byEdge.u,benke:byEdge.y+byEdge.u+byEdge.d+byEdge.b,critUp,critDown,focus,byEdge,subAvg,subWeak,lineTk:ben,lineBk:benke};
  const histQ={};uniq.forEach(x=>{histQ[x.n]={z:x.z,r:x.r};});
  /* 导入考试的通报稿：至少填基础字段，避免 rp 页空白（老师按既有模板手动补充细节） */
  const diffAll=(uniq.reduce((a,x)=>a+(x.z||0),0)/Math.max(1,uniq.filter(x=>x.z!=null).length));
  const report={title:(CLS||"高三16班")+" · 导入考试通报",sub:todayStr()+" · 班主任发布",
    paras:[`本次导入考试，我班 ${uniq.length} 人参考，班级均分 ${diffAll.toFixed(1)} 分。`,
           `达本一线上 ${byEdge.y+byEdge.u} 人，达本科线上 ${byEdge.y+byEdge.u+byEdge.d+byEdge.b} 人，临界同学 ${critUp.length+critDown.length} 人，老师已安排一对一帮扶。`],
    groups:[{t:"🏆 达本一名单",names:uniq.filter(x=>x.e==="y"||x.e==="u").map(x=>x.n)},
            {t:"🚀 进步之星",names:[]}],
    tip:"温馨提示：成绩仅反映阶段学习情况，请家长多鼓励、少比较。如有疑问欢迎与班主任联系。"};
  return {students:uniq,histQ,stats:statsObj,subjects,subWeak,report};
}
function mergeExam(name,exam){
  DATA.exams[name]=exam;
  _clearRankCache();  /* 数据替换后名次表必须重算，否则成绩页会显示旧名次 */
  if(!DATA.meta.examOrder.includes(name))DATA.meta.examOrder.push(name);
  DATA.meta.default=name;CUR_EXAM=name;
  recomputeTrail();
  try{LSset("g16_data",DATA);}catch(e){}
  try{renderExamBar();}catch(e){}
}
function importDataJson(inp){
  const f=inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=async()=>{try{const d=JSON.parse(r.result);if(!d||!d.exams||!d.meta)throw 0;
    if(!await cfmWait("用该数据包整体替换当前数据（含 "+Object.keys(d.exams).length+" 场考试）？")){inp.value="";return;}
    DATA=d;CUR_EXAM=d.meta.default||Object.keys(d.exams)[0];LSset("g16_data",DATA);toast("📦 已导入数据包");setTimeout(()=>location.reload(),300);}
  catch(e){cfmNotice("导入失败：不是有效的工作台数据包(JSON)。");}inp.value="";};
  r.readAsText(f);
}
async function resetImported(){
  if(!await cfmWait("恢复为内置数据？已导入数据将从本设备清除（若需保留请先导出备份JSON）。"))return;
  try{localStorage.removeItem("g16_data");}catch(e){}
  toast("已恢复内置数据");setTimeout(()=>location.reload(),300);
}

/* ---------- 积分 ---------- */
let PT_RANGE='week', PT_PERSON=null;
function ptRangeStart(range){
  const d=new Date(),p=n=>String(n).padStart(2,"0"),fmt=x=>`${x.getFullYear()}-${p(x.getMonth()+1)}-${p(x.getDate())}`;
  if(range==='week')return fmt(new Date(d.getTime()-((d.getDay()+6)%7)*86400000));
  if(range==='month')return fmt(new Date(d.getFullYear(),d.getMonth(),1));
  return "";
}
function ptStatData(range){
  const st=ptRangeStart(range);
  const rows=LS("g16_pt",[]).filter(e=>{const ds=ptDateStr(ptTime(e));return !st||ds.slice(0,10)>=st;});
  const bySrc={},byName={};let plus=0,minus=0;
  rows.forEach(e=>{const d=+e.delta||0;if(d>=0)plus+=d;else minus+=d;const k=e.source||"manual";bySrc[k]=(bySrc[k]||0)+d;byName[e.name]=(byName[e.name]||0)+d;});
  const srcs=Object.entries(bySrc).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
  const top=Object.entries(byName).sort((a,b)=>b[1]-a[1]).slice(0,5);
  return {rows,st,plus,minus,net:plus+minus,srcs,top,people:Object.keys(byName).length};
}
function ptStatHTML(){
  const S=ptStatData(PT_RANGE),max=S.srcs.length?Math.max(...S.srcs.map(x=>Math.abs(x[1]))):1;
  const seg=[["week","本周"],["month","本月"],["all","全部"]].map(([v,l])=>
    `<button class="rs ${PT_RANGE===v?'on':''}" style="min-height:34px;padding:5px 14px" onclick="ptStatSet('${v}')">${l}</button>`).join("");
  let h=`<div class="card" id="ptStat"><h3>📊 积分统计</h3>
    <div class="rec-seg">${seg}</div>
    <div class="note" style="margin:6px 0 10px">${S.st?'统计区间：'+S.st+' 起':'统计区间：全部流水'} · 涉及 ${S.people} 人</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <span style="background:#e8f5e9;color:#2e7d32;border:1px solid #a5d6a7;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:800">加分 +${S.plus}</span>
      <span style="background:#fff3e0;color:#e65100;border:1px solid #ffcc80;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:800">扣分 ${S.minus}</span>
      <span style="background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:800">净分 ${S.net>0?'+':''}${S.net}</span>
    </div>`;
  if(S.srcs.length){
    h+=`<div style="font-size:12.5px;font-weight:800;color:#475569;margin-bottom:5px">来源分布（按绝对值）</div>`;
    S.srcs.forEach(([k,v])=>{
      const w=Math.max(4,Math.round(Math.abs(v)/max*100));
      h+=`<div style="display:flex;align-items:center;gap:8px;margin:5px 0;font-size:12.5px"><span style="min-width:66px">${esc(SRC[k]||k)}</span><div style="flex:1;height:9px;background:#f1f5f9;border-radius:99px;overflow:hidden"><div style="width:${w}%;height:100%;background:${v>=0?'#4caf50':'#ef5350'};border-radius:99px"></div></div><b style="min-width:40px;text-align:right;color:${v>=0?'var(--ok)':'var(--red)'}">${v>0?'+':''}${v}</b></div>`;
    });
    h+=`<div style="margin-top:10px;font-size:12.5px;font-weight:800;color:#475569">区间积分前 5</div><div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px">`;
    S.top.forEach(([n,v])=>{h+=`<span class="chip" style="background:#eef2ff;border-color:#c7d2fe;color:#3b4cca;cursor:pointer" onclick="ptPerson('${esc(n)}')">${esc(n)} ${v>0?'+':''}${v}</span>`;});
    h+=`</div>`;
  }else h+=`<div class="empty">该区间暂无积分记录</div>`;
  return h+`</div>`;
}
function ptStatSet(r){PT_RANGE=r;const b=document.getElementById("ptStat");if(b)b.innerHTML=ptStatHTML();}
function ptPersonHTML(){
  if(!PT_PERSON)return "";
  const PT=LS("g16_pt",[]).filter(e=>e.name===PT_PERSON).sort((a,b)=>ptTime(b)-ptTime(a));
  const sum=PT.reduce((s,e)=>s+(+e.delta||0),0);
  let h=`<div class="card"><h3>👤 ${esc(PT_PERSON)} · 全部积分明细</h3>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
      <span style="font-size:13px;color:var(--mut)">共 ${PT.length} 条 · 累计 <b style="color:${sum>0?'var(--ok)':sum<0?'var(--red)':'var(--ink)'}">${sum>0?'+':''}${sum}</b> 分</span>
      <button class="sel" style="min-height:34px;padding:4px 12px;cursor:pointer" onclick="ptPersonClose()">✕ 关闭</button></div>`;
  if(!PT.length)h+=`<div class="empty">暂无积分记录</div>`;
  PT.slice(0,60).forEach(e=>{
    h+=`<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:7px 2px;border-bottom:1px solid #f1f5f9;font-size:13px"><div><span style="color:var(--mut);font-size:11.5px">${esc(ptDateStr(ptTime(e)))}</span> ${srcTag(e.source)} <span style="color:var(--mut);font-size:12px">${esc(e.reason||"")}</span></div><div style="display:flex;gap:10px;align-items:center;flex:none"><b style="color:${e.delta>0?'var(--ok)':'var(--red)'}">${e.delta>0?'+':''}${e.delta}</b><span style="color:#ef5350;cursor:pointer;font-size:12px" onclick="ptDel(${e.id})">删</span></div></div>`;
  });
  if(PT.length>60)h+=`<div class="note">仅显示最近 60 条，完整明细请导出 Excel</div>`;
  return h+`</div>`;
}
function ptPerson(n){PT_PERSON=(PT_PERSON===n)?null:n;const b=document.getElementById("ptPerson");if(b)b.innerHTML=ptPersonHTML();}
function ptPersonClose(){PT_PERSON=null;const b=document.getElementById("ptPerson");if(b)b.innerHTML="";}
function vPoints(){
  let PT=LS("g16_pt",[]);
  const bal={};roster().forEach(n=>bal[n]=0);PT.forEach(e=>{if(bal[e.name]!=null)bal[e.name]+=e.delta;});
  const board=Object.entries(bal).sort((a,b)=>b[1]-a[1]);
  let h=`<div class="card"><h3>💯 班级积分</h3>    <div class="toolbar">
      <select class="sel" id="ptName">${roster().map(n=>`<option>${n}</option>`).join("")}</select>
      <input class="sel" id="ptDelta" type="number" placeholder="分值(+/-)" style="max-width:90px">
      <input class="sel" id="ptReason" placeholder="事由，如：作业优秀" style="max-width:120px">
      <button class="sel" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700;cursor:pointer" onclick="ptAdd()">+ 记录</button>
    </div>
    <div class="toolbar">
      <span style="font-size:13px;color:var(--mut)">快捷表扬</span>
      <input class="sel" id="ptPraise" type="number" value="2" style="max-width:60px"> 分
      <button class="sel" style="background:#e8f5e9;border:1.5px solid #43a047;color:#2e7d32;cursor:pointer;font-weight:700" onclick="praiseAdd()">👍 表扬加分</button>
    </div>
    <div class="note">表扬 / 作业未交自动写入积分；手动记录用于其它加减分。</div>
  </div>`;
  h+=ptStatHTML();
  h+=`<div class="card"><h3>🏅 积分排行榜</h3><div class="note" style="margin:4px 0 8px">点姓名查看该生全部积分流水</div><div style="overflow-x:auto"><table><tr><th>#</th><th>姓名</th><th>积分</th></tr>`;
  board.forEach(([n,v],i)=>{h+=`<tr onclick="ptPerson('${esc(n)}')" style="cursor:pointer${PT_PERSON===n?';background:#eef2ff':''}"><td>${i+1}</td><td><b>${esc(n)}</b></td><td style="font-weight:800;color:${v>0?'var(--ok)':v<0?'var(--red)':'var(--ink)'}">${v>0?'+':''}${v}</td></tr>`;});
  h+=`</table></div></div>`;
  h+=`<div id="ptPerson">${ptPersonHTML()}</div>`;
  h+=`<div class="card"><h3>🧾 最近记录</h3>`;
  if(!PT.length)h+=`<div class="empty">暂无积分记录</div>`;
  PT.slice().reverse().slice(0,30).forEach(e=>{h+=`<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 2px;border-bottom:1px solid #f1f5f9"><div><b>${esc(e.name)}</b>${srcTag(e.source)} <span style="color:var(--mut);font-size:12px">${esc(e.reason||"")}</span></div><div style="display:flex;gap:10px;align-items:center"><span style="font-weight:800;color:${e.delta>0?'var(--ok)':'var(--red)'}">${e.delta>0?'+':''}${e.delta}</span><span style="color:#ef5350;cursor:pointer;font-size:12px" onclick="ptDel(${e.id})">删</span></div></div>`;});
  h+=`</div>`;
  h+=`<div class="toolbar" style="margin-top:6px"><button class="act-btn" onclick="exportPoints()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button><label class="act-btn imp"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M5 3h14"/></svg></span><span class="lb">恢复</span><input type="file" accept="application/json" style="display:none" onchange="importBackup(this)"></label></div>`;
  return h;
}
function praiseAdd(){
  const name=document.getElementById("ptName").value;
  if(!name){cfmNotice("请先选择学生");return;}
  const v=parseInt(document.getElementById("ptPraise").value,10);
  if(isNaN(v)||v<=0){cfmNotice("表扬分值为正数");return;}
  const PT=LS("g16_pt",[]);PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name,delta:v,reason:"表扬",source:"praise"});
  LSset("g16_pt",PT);refresh();
}
function ptAdd(){const name=document.getElementById("ptName").value;const delta=parseInt(document.getElementById("ptDelta").value,10);const reason=document.getElementById("ptReason").value.trim();if(!name||isNaN(delta)||delta===0){cfmNotice("请选择学生并填写非零分值");return;}const PT=LS("g16_pt",[]);PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name,delta,reason,source:"manual"});LSset("g16_pt",PT);refresh();}
function ptDel(id){PT_markDel(id);LSset("g16_pt",LS("g16_pt",[]).filter(e=>e.id!==id));refresh();}

/* ---------- 谈心谈话记录 ---------- */
const CHAT_TYPES=["学习习惯","心理疏导","家校沟通","违纪教育","目标激励","其他"];
let CHAT_VIEW='head';      // head=班主任(综合) | sub=任课(选科)
let CHAT_SUB='物理';
let CHAT_ROLL=0;           // 话术散列固定项：同一学生不同情况自动生成不同说法，不再提供手动换版
let CHAT_PROFILE_NAME='';  // 谈心页可视化成绩画像：当前查看的学生（输入姓名 / 点「谈」时切换）
/* 话术多样化：姓名+视角+考试场+已谈次数+手动换版数 做稳定散列，
   不同学生自然落到不同句式；同一人每次打开仍是同一版，不会乱跳。 */
function chatSeed(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function chatPick(arr,seed,idx){return arr[(seed+(idx||0))%arr.length];}
function std(arr){if(arr.length<2)return 0;const m=arr.reduce((a,b)=>a+b,0)/arr.length;return Math.sqrt(arr.reduce((a,b)=>a+(b-m)*(b-m),0)/arr.length);}
function chatRecommend(){
  if(!DATA||!DATA.exams||!EXAMS||!EXAMS().length) return {rows:[],err:"暂无成绩数据"};
  const exs=EXAMS(),k=exs.length,N=stu().length;
  const CH=LS("g16_chat",[]);const recCnt=n=>CH.filter(c=>c.name===n).length;
  const rows=[];
  stu().forEach(s=>{
    const name=s.n;let score=0;const tags=[];
    const sig=chatLocalSignals(name);
    if(sig.hwMiss>=2){score+=Math.min(30,sig.hwMiss*5);tags.push(["作业未交"+sig.hwMiss+"次","hw"]);}
    if(sig.rollLeave>=2){score+=Math.min(30,sig.rollLeave*6);tags.push(["请假"+sig.rollLeave+"次","roll"]);}
    if(sig.disc){score+=Math.min(30,sig.disc*10);tags.push(["违纪"+sig.disc+"次","disc"]);}
    if(sig.recMiss>=2){score+=Math.min(24,sig.recMiss*5);tags.push(["抽背未过"+sig.recMiss+"次","rec"]);}
    /* 覆盖优先：从未谈过加权，近7天刚谈过降权，避免同几人反复霸占推荐位 */
    if(!sig.chatCnt&&score>0)score+=12;
    else if(sig.chatDays!=null&&sig.chatDays<=7)score=Math.max(0,score-25);
    if(CHAT_VIEW==='sub'){
      const sub=CHAT_SUB,v=s.s&&s.s[sub];if(v==null)return;
      const rate=v/FULL[sub],rm=rankMap(CUR_EXAM,sub),rr=rm[name],vN=Object.keys(rm).length||N;
      /* 名次数字越小越好：cur>prev 才是退步。这里 d=cur-prev(正=退步幅度)，与 s.p=prev-cur(正=进步) 口径相反，勿混用 */
      if(k>=2){const rks=examStuSubjRank(name,sub),cur=rks[k-1],prev=rks[k-2];if(cur!=null&&prev!=null){const d=cur-prev;if(d>0){score+=Math.min(90,d/vN*200+25);tags.push([sub+"退步"+d+"名","down"]);}}}
      const rates=examStuRate(name,sub).filter(x=>x!=null);if(rates.length>=2){const sd=std(rates);if(sd>=8){score+=Math.min(35,sd);tags.push(["波动 ±"+Math.round(sd)+"%","wave"]);}}
      if(rate<0.6){score+=(rate<0.45?65:40);tags.push([sub+"仅"+(rate*100).toFixed(0)+"%","weak"]);}
      if(rr!=null&&rr>Math.round(vN*0.66)){score+=45;tags.push([sub+"后段 "+rr+"名","edge"]);}
      rows.push({name,score,tags,talk:recCnt(name),sig,mate:sub+" "+(rate*100).toFixed(0)+"%"+(rr?(" · 第"+rr+"名"):"")});
    }else{
      const z=s.z,r=s.r;
      /* 名次数字越小越好：cur>prev 才是退步。d=cur-prev(正=退步)，与 s.p=prev-cur(正=进步) 相反 */
      if(k>=2){const ranks=examStuRank(name),cur=ranks[k-1],prev=ranks[k-2];if(cur!=null&&prev!=null){const d=cur-prev;if(d>0){score+=Math.min(90,d/N*200+20);tags.push(["退步"+d+"名","down"]);}}
        const zs=examStuZ(name).filter(x=>x!=null);if(zs.length>=2){const sd=std(zs);if(sd>=8){score+=Math.min(35,sd);tags.push(["波动 ±"+Math.round(sd),"wave"]);}}}
      if(r!=null&&r>Math.round(N*0.66)){score+=(r>N*0.83?70:45);tags.push(["后段 "+r+"/"+N+"名","edge"]);}
      const weak=SUBJ_SCORED.map(sb=>({sub:sb,v:s.s?.[sb]})).filter(o=>o.v!=null).sort((a,b)=>(a.v/FULL[a.sub])-(b.v/FULL[b.sub]));
      if(weak.length){const w0=weak[0],rt=w0.v/FULL[w0.sub];if(rt<0.6){score+=(rt<0.45?60:40);tags.push(["弱科 "+w0.sub+" "+(rt*100).toFixed(0)+"%","weak"]);}}
      rows.push({name,score,tags,talk:recCnt(name),sig,mate:(r?("第"+r+"名"):"")+(z!=null?(" · 综合"+z):"")});
    }
  });
  const flt=rows.filter(x=>x.score>=5).sort((a,b)=>b.score-a.score);
  return {rows:flt.slice(0,8),err:null};
}
function chatRecHTML(){
  const rec=chatRecommend();
  if(rec.err)return `<div class="card"><h3>🎯 成绩预警 · 待谈推荐</h3><div class="empty">${rec.err}</div></div>`;
  const seg=`<div class="rec-seg"><button class="rs ${CHAT_VIEW==='head'?'on':''}" onclick="chatView('head')">👔 班主任</button><button class="rs ${CHAT_VIEW==='sub'?'on':''}" onclick="chatView('sub')">📚 任课老师</button></div>`;
  const subBar=CHAT_VIEW==='sub'?`<div class="rec-subs">${SUBJ_SCORED.map(sb=>`<span class="rsb ${CHAT_SUB===sb?'on':''}" onclick="chatSub('${sb}')">${sb}</span>`).join('')}</div>`:'';
  const body=!rec.rows.length?`<div class="empty">当前成绩信号下暂无显著预警 ✅</div>`:`<div class="rec-list">`+rec.rows.map(x=>`<div class="rec-row"><div class="rec-main" onclick="jumpStu('${esc(x.name)}')"><div class="rec-h"><b>${esc(x.name)}</b><span class="rec-mate">${esc(x.mate)}</span>${x.talk?`<span class="rec-talked">已谈${x.talk}次</span>`:''}</div><div class="rec-tags">${x.tags.map(t=>`<span class="rec-tag ${t[1]}">${esc(t[0])}</span>`).join('')}</div></div><button class="rec-btn" onclick="chatFill('${esc(x.name)}')">💬 谈(填稿)</button></div>`).join('')+`</div>`;
  return `<div class="card rec-card"><h3>🎯 成绩预警 · 待谈推荐</h3><div class="note">依成绩信号（退步 / 临界 / 偏科 / 波动）＋本机记录（作业 / 请假 / 违纪 / 抽背）排序 · 未谈过优先、7天内刚谈过靠后 · 取最需关注 ${rec.rows.length} 人 · 点「谈(填稿)」自动生成个性化谈话稿并填入下方 · 改完点添加记录</div>${seg}${subBar}${body}</div>`;
}
function chatView(v){CHAT_VIEW=v;refresh();}
function chatSub(s){CHAT_SUB=s;refresh();}
/* 本机行为信号：作业/考勤/违纪/抽背/培优/谈心/积分，给谈话稿补“学习之外的真实证据”。
   只在教师端读取；家长版锁在查询页，不展示这些登记数据。 */
function chatLocalSignals(name){
  const o={hwMiss:0,hwLast:"",hwSubs:{},ptSum:0,ptBad:0,ptGood:0,
    rollLate:0,rollAbsent:0,rollLeave:0,disc:0,discLast:"",
    recMiss:0,recLast:"",recSubs:{},pyPlus:0,pyMinus:0,pyNote:"",
    chatCnt:0,chatFollow:0,chatLast:"",chatDays:null,boarder:false,tags:[]};
  try{
    o.boarder=(DATA.meta.boarders||[]).includes(name);
    LS("g16_hw",[]).forEach(h=>{
      const done=new Set(h.done||[]),aud=(typeof audList==='function')?audList(h):(h.aud||[]);
      if(!aud.includes(name)||done.has(name))return;
      o.hwMiss++;if(!o.hwLast)o.hwLast=((h.date||"")+" "+(h.subject||"")).trim();
      const sb=h.subject||"其他";o.hwSubs[sb]=(o.hwSubs[sb]||0)+1;
    });
    LS("g16_pt",[]).forEach(e=>{if(e.name!==name)return;const d=+e.delta||0;o.ptSum+=d;if(d<0)o.ptBad++;if(d>0)o.ptGood++;});
    const ROLL=LS("g16_roll",{});
    Object.keys(ROLL).forEach(d=>{const st=(ROLL[d]||{})[name];if(st==="迟")o.rollLate++;else if(st==="缺")o.rollAbsent++;else if(st==="请")o.rollLeave++;});
    const DS=LS("g16_disc",[]).filter(x=>x.name===name);o.disc=DS.length;
    if(DS.length){const d=DS[DS.length-1];o.discLast=((d.type||"")+(d.desc?"："+d.desc:"")).trim();}
    LS("g16_recite",[]).forEach(r=>{
      const done=new Set(r.done||[]),aud=(typeof recAudList==='function')?recAudList(r):(r.aud||[]);
      if(!aud.includes(name)||done.has(name))return;
      o.recMiss++;if(!o.recLast)o.recLast=((r.date||"")+" "+(r.subject||"")).trim();
      const sb=r.subject||"其他";o.recSubs[sb]=(o.recSubs[sb]||0)+1;
    });
    const P=LS("g16_py",{})[name]||{};o.pyPlus=P.peiyou||0;o.pyMinus=P.bucha||0;o.pyNote=P.note||"";
    const CH=LS("g16_chat",[]).filter(c=>c.name===name);o.chatCnt=CH.length;o.chatFollow=CH.filter(c=>c.follow).length;
    if(CH.length){
      o.chatLast=CH[CH.length-1].text||"";
      const d=CH[CH.length-1].date,t=d?new Date(d).getTime():NaN;
      if(!isNaN(t))o.chatDays=Math.max(0,Math.floor((Date.now()-t)/864e5));
    }
  }catch(e){}
  if(o.hwMiss)o.tags.push(["作业未交"+o.hwMiss+"次","hw"]);
  if(o.rollLeave)o.tags.push(["请假"+o.rollLeave+"次","roll"]);
  if(o.disc)o.tags.push(["违纪"+o.disc+"次","disc"]);
  if(o.recMiss)o.tags.push(["抽背未过"+o.recMiss+"次","rec"]);
  return o;
}
/* 成绩画像：把本次横向对比、纵向趋势、学科结构、分数线差距一次算清，供谈话稿直接引用。 */
function chatScoreAnalysis(name){
  const exs=EXAMS(),k=exs.length,N=stu().length,s=byN(name)||{};
  const st=EX().stats||{},avg=st.avg,lineBk=st.lineBk,lineTk=st.lineTk;
  const zs=examStuZ(name),rs=examStuRank(name);
  const zsOk=zs.filter(x=>x!=null&&!isNaN(x)),wave=zsOk.length>=2?Math.round(std(zsOk)):0;
  const trend=zs.slice(-3).map(x=>x==null?"—":x).join("→");
  const trendN=zs.slice(-3).filter(x=>x!=null).length;
  const dz=(zs[k-1]!=null&&zs[k-2]!=null)?+(zs[k-1]-zs[k-2]).toFixed(1):null;
  const dr=(rs[k-1]!=null&&rs[k-2]!=null)?(rs[k-1]-rs[k-2]):null;
  const subs=SUBJ_SCORED.map(sb=>{
    const v=s.s?.[sb],hist=examStuSubj(name,sb),prev=hist[k-2];
    const rate=v!=null&&FULL[sb]?Math.round(v/FULL[sb]*100):null;
    const rankMapNow=rankMap(CUR_EXAM,sb),rank=rankMapNow[name]!=null?rankMapNow[name]:null;
    const savg=st.subAvg&&st.subAvg[sb]!=null?st.subAvg[sb]:null;
    const diff=(v!=null&&savg!=null)?+(v-savg).toFixed(1):null;
    const delta=(v!=null&&prev!=null)?+(v-prev).toFixed(1):null;
    return {sub:sb,v,rate,rank,savg,diff,delta};
  }).filter(x=>x.v!=null);
  const scoreOf=x=>Math.max(0,-(x.diff||0))+Math.max(0,-(x.delta||0))*1.2+(x.rate<45?14:0)+(x.rate<60?8:0);
  const priority=subs.slice().sort((a,b)=>scoreOf(b)-scoreOf(a))
    .filter(x=>(x.diff!=null&&x.diff<0)||(x.rate!=null&&x.rate<60)).slice(0,2);
  if(!priority.length&&subs.length)priority.push(subs.slice().sort((a,b)=>(a.rate||0)-(b.rate||0))[0]);
  const gapBk=(lineBk!=null&&s.z!=null)?+(lineBk-s.z).toFixed(1):null;
  const gapTk=(lineTk!=null&&s.z!=null)?+(lineTk-s.z).toFixed(1):null;
  const lineTxt=[
    gapBk!=null?(gapBk>0?`距本科线${lineBk}差${gapBk}分`:`已过本科线${lineBk} ${Math.abs(gapBk)}分`):"",
    gapTk!=null?(gapTk>0?`距本一线${lineTk}差${gapTk}分`:`已过本一线${lineTk} ${Math.abs(gapTk)}分`):""
  ].filter(Boolean).join("；");
  const avgGap=(avg!=null&&s.z!=null)?+(s.z-avg).toFixed(1):null;
  const plan=chatScorePlan(name,{subs,gapBk,gapTk,lineBk,lineTk});
  /* 各科明细已完整搬进谈心页画像（表格+雷达），文字稿不再重复罗列，避免教师现场念两遍。 */
  const text=`【成绩画像】本次综合${s.z}分，班级第${s.r}/${N}名${s.l!=null?`，年级第${s.l}名`:""}，${avgGap!=null?`班均${avg}，${avgGap>=0?"高":"低"}${Math.abs(avgGap)}分`:""}${lineTxt?`；${lineTxt}`:""}。近${trendN}次综合${trend}${dz!=null?`，较上次${dz>0?"+":""}${dz}分`:""}${dr!=null&&dr!=0?`，名次${dr>0?"退":"进"}${Math.abs(dr)}名`:""}${wave?`，波动±${wave}分`:""}。各科分数与强弱见上方成绩画像。`;
  return {text,subs,priority,gapBk,gapTk,avgGap,wave,dz,dr,lineBk,lineTk,avg,plan};
}
/* 冲线提分方案：真实差值 + 按各科「现实可补空间」倒推目标分，不画饼。
   空间来自三处真实数据：距满分余量、距班均差距、本人历史最高分（曾达到过=可达）。
   按空间大→得分率低→低于班均排序，依次分配差额，封顶于空间；空间不够就如实写「还差X分」。 */
function chatScorePlan(name,an){
  const s=byN(name)||{},st=EX().stats||{},z=s.z;
  const lineBk=st.lineBk,lineTk=st.lineTk;
  if(z==null||lineBk==null&&lineTk==null)return null;
  let target,targetName;
  if(lineBk!=null&&z<lineBk){target=lineBk;targetName="本科线";}
  else if(lineTk!=null&&z<lineTk){target=lineTk;targetName="本一线";}
  else if(lineTk!=null){target=lineTk+10;targetName="稳达本一（本一线+10）";}
  else {target=lineBk+10;targetName="稳达本科（本科线+10）";}
  const gap=Math.max(0,+(target-z).toFixed(1));
  const subj=(an.subs||[]).map(x=>{
    const full=FULL[x.sub]||100,head=Math.max(0,+(full-x.v).toFixed(1));
    const hs=examStuSubj(name,x.sub).filter(y=>y!=null&&!isNaN(y));
    const best=hs.length?Math.max.apply(null,hs):x.v;
    const toBest=Math.max(0,+(best-x.v).toFixed(1));
    let space=Math.min(head,Math.max(4,Math.round(Math.max(0,-(x.diff||0))*0.6),Math.min(toBest,10)));
    if(x.rate!=null&&x.rate<45)space=Math.min(head,Math.max(space,8));
    if(x.diff!=null&&x.diff>=0)space=Math.min(space,6);
    return {sub:x.sub,v:x.v,diff:x.diff,rate:x.rate,best,space};
  }).filter(x=>x.space>=1&&x.v!=null);
  if(!subj.length)return null;
  subj.sort((a,b)=>(b.space-a.space)||((a.rate||100)-(b.rate||100))||((a.diff||0)-(b.diff||0)));
  const picks=[];let left=gap;
  for(const it of subj.slice(0,4)){
    if(left<1)break;
    const give=Math.min(it.space,left);
    if(give<1)break;
    picks.push({sub:it.sub,v:it.v,diff:it.diff,best:it.best,gain:give,next:+(it.v+give).toFixed(1),space:it.space});
    left=+(left-give).toFixed(1);
  }
  const sumGain=+(picks.reduce((a,p)=>a+p.gain,0)).toFixed(1);
  const txt=picks.map(p=>{
    let why="把基础分拿稳";
    if(gap<=2&&p.gain<=2)why="再拿这几分就够线";
    else if(p.diff!=null&&p.diff<=-6&&p.gain<=Math.abs(p.diff)*0.85)why=`先追班均差的${Math.abs(p.diff)}分`;
    else if(p.best!=null&&p.best-p.v>=p.gain)why=`你考过${Math.round(p.best)}分，先拿回丢掉的`;
    else if(p.rate!=null&&p.rate<50)why="低分题空间大，先把会的做对";
    return `${p.sub}${p.v}→${p.next}（+${p.gain}，${why}）`;
  }).join("、");
  const lead=picks[0]?picks[0].sub:"弱科";
  const hasWeak=(an.subs||[]).some(x=>(x.diff!=null&&x.diff<-2)||(x.rate!=null&&x.rate<55));
  let text;
  /* 边界：gap>0 但没有任何科目有可补空间(picks空)时，不能写「最划算的是：；合计+0分」这种空方案 */
  if(!picks.length&&gap>0){
    const weakest=(an.subs||[]).slice().sort((a,b)=>(a.rate||0)-(b.rate||0))[0];
    text=`【冲线方案】${targetName}${target}，现在差${gap}分；当前各科分数的可补空间都很小，一次性补齐不现实。先把${weakest?weakest.sub:"最弱的一科"}的基础题做对、减少无谓失分，一科一科慢慢追，别想着一步到位。`;
  }
  else if(gap<=0)text=hasWeak
    ?`【冲线方案】综合${z}分已站上${targetName}，下一步稳住${lead}，别让成绩掉回去。`
    :`【冲线方案】综合${z}分已站上${targetName}，各科没有明显短板，下一步是把强项拉得更稳，冲更高目标。`;
  else if(left<=0.5)text=`【冲线方案】${targetName}${target}，现在差${gap}分。按各科可补空间这样分：${txt}；${picks.length}科按目标补齐合计+${sumGain}分，正好够到${targetName}。先盯${lead}这一科，把最容易拿的分拿到手。`;
  else text=`【冲线方案】${targetName}${target}，现在差${gap}分。按各科现实空间，最划算的是：${txt}；合计+${sumGain}分。先把这${sumGain}分拿到，距${targetName}还差${Math.max(0,+(gap-sumGain).toFixed(1))}分，下一阶段再补其余科目，分步冲线。`;
  /* 提醒：空间用满仍不足时如实写，不画饼；差距很大时先立第一阶段目标 */
  return {text,target,targetName,gap,picks,sumGain,left,lineBk,lineTk};
}
/* 谈心稿生成器：按当前视角 + 真实成绩信号 + 本机行为记录生成可直接抄录的谈话稿。
   不写死名单——换考试、换视角、换本机记录实时匹配；点「谈」只填框，老师改完再确认保存。 */
function chatDraft(name,row){
  const s=byN(name);if(!s)return "";
  const exs=EXAMS(),k=exs.length,N=stu().length;
  const sig=chatLocalSignals(name);
  const an=chatScoreAnalysis(name);
  const seed=chatSeed(name+"|"+CHAT_VIEW+"|"+CHAT_SUB+"|"+CUR_EXAM+"|"+sig.chatCnt+"|"+CHAT_ROLL);
  const pick=(arr,i)=>chatPick(arr,seed,i);
  const ranked=(s.s?Object.entries(s.s).filter(([k2,v])=>v!=null&&FULL[k2]).map(([sub,v])=>({sub,v,rt:v/FULL[sub]})).sort((a,b)=>a.rt-b.rt):[]);
  /* 强项按真实相对优势选：高于班均＋得分率≥60%＋班内名次靠前；没达标则退到名次最靠前的一科。
     不按 diff 绝对值选——高分学生 diff 大只是因卷子难，低分科也可能 diff 最大，会误判成强项。 */
  const relGood=an.subs.filter(x=>x.rate>=60&&x.diff!=null&&x.diff>=0)
    .sort((a,b)=>((a.rank||999)-(b.rank||999))||((b.rate-a.rate)))[0];
  const goodSub=relGood||an.subs.slice().sort((a,b)=>((a.rank||999)-(b.rank||999))||((b.rate||0)-(a.rate||0)))[0]||null;
  const weakSubs=ranked.filter(x=>x.rt<0.66).slice(0,2);
  const tg=tgtOf(name);
  const ranks=examStuRank(name),zs=examStuZ(name);
  const back=(ranks.length>=2&&ranks[k-1]!=null&&ranks[k-2]!=null)?(ranks[k-1]-ranks[k-2]):0; // 正=退步
  const scoreUp=(zs.length>=2&&zs[k-1]!=null&&zs[k-2]!=null)?(zs[k-1]-zs[k-2]):0;
  const wave=std(zs.filter(x=>x!=null))>=8?Math.round(std(zs.filter(x=>x!=null))):0;
  const pct=(v,sub)=>v!=null&&FULL[sub]?(v/FULL[sub]*100).toFixed(0):null;
  let good="",problems=[],acts=[],goal="",review="";
  if(sig.chatCnt){
    const last=sig.chatLast.length>26?sig.chatLast.slice(0,26)+"…":sig.chatLast;
    const key=last||"先稳住状态";
    if(sig.chatFollow){
      /* 待回访：先把上次的约定摆到最前面明确回账，不能只靠一句「聊到」带过 */
      review=pick([
        `上次谈完标了回访——「${key}」，这次先对账：做到了没有？`,
        `有一条回访没销：上次约定「${key}」，先看落实得怎么样。`,
        `上次留下的「${key}」还挂着回访，今天头一件就是回看这件事。`,
        `先把回访还上：上次说的「${key}」，这次得有个说法。`
      ],4);
    }else{
      review=pick([
        `上次我们聊到「${key}」，这次先看有没有做到。`,
        `还记得上次说的「${key}」吗？这次先对对账。`,
        `从上次「${key}」到现在，我们先看看变化。`,
        `上次留下的「${key}」，这次该有回音了。`,
        `先把上次的「${key}」接上，再谈这次。`
      ],4);
    }
  }
  if(CHAT_VIEW==='sub'){
    const sub=CHAT_SUB,v=s.s?.[sub],rt=pct(v,sub),rts=examStuRate(name,sub).filter(x=>x!=null);
    const subjRank=examStuSubjRank(name,sub),sr=subjRank[k-1],sp=subjRank[k-2];
    const subBack=(sr!=null&&sp!=null)?(sr-sp):0;
    const subWave=rts.length>=2?Math.round(std(rts)):0;
    const avgSub=(EX().stats&&EX().stats.subAvg&&EX().stats.subAvg[sub])||null;
    const gap=avgSub!=null&&v!=null?avgSub-v:null;
    /* 目标分与冲线方案同源，提前算一次供问题段和收尾共用 */
    const planP=(an.plan&&an.plan.picks||[]).find(p=>p.sub===CHAT_SUB);
    if(goodSub&&goodSub.sub===sub&&rt!=null)good+=pick([
      `${sub}是你的强项（${v}分，得分率${rt}%），说明这门课你学得进去。`,
      `${sub}这次${v}分、得分率${rt}%，是你手里最稳的一张牌。`,
      `先说${sub}：${v}分、得分率${rt}%，这块你是能学明白的。`,
      `${sub}${v}分、得分率${rt}%，别小看这份底子。`
    ],1);
    else if(gap!=null&&gap<=0)good+=pick([
      `${sub}这次${v}分，得分率${rt}%，达到班级均分${avgSub}，底子还在。`,
      `${sub}${v}分，得分率${rt}%，跟上了班均${avgSub}，说明路子没走偏。`,
      `这次${sub}拿到${v}分、得分率${rt}%，至少站到了班均${avgSub}这条线上。`
    ],1);
    else good+=pick([
      `作为你的${sub}老师，我想和你认真聊聊这门课。`,
      `今天单把${sub}拿出来说说，咱们不绕弯子。`,
      `${sub}这门课，我琢磨了很久，想跟你对一对。`,
      `这次${sub}的情况，我觉得有必要坐下来谈清楚。`
    ],1);
    if(sig.boarder)good+=pick([
      `你住校，晚自习时间其实比走读同学更整块，关键是怎么用在这门课上。`,
      `住校的好处是晚上有整段时间，${sub}最需要的就是这种连续劲。`,
      `你在校住，晚自习别只顾赶作业，${sub}得专门留一块时间。`
    ],2);
    /* 分数/班均差/退步/波动已在【画像】与【冲线作用】写全，问题段不再复读，
       改为一句「离目标还差多少」的量化前瞻 + 本机行为记录 */
    if(planP&&v!=null)problems.push(`按冲线目标${sub}还差${+(planP.next-v).toFixed(1)}分`);
    else if(rt!=null&&rt<60)problems.push(`${sub}离及格线还差${+(FULL[sub]*0.6-v).toFixed(0)}分`);
    const hwN=sig.hwSubs[sub]||0,recN=sig.recSubs[sub]||0;
    if(hwN)problems.push(`本机记录里${sub}作业有${hwN}次没交${sig.hwLast?`（最近${sig.hwLast}）`:""}`);
    if(recN)problems.push(`${sub}抽背有${recN}次没过`);
    if(!problems.length)problems.push(`${sub}还有提升空间`);
    if(rt!=null&&rt<45){
      acts.push(pick([
        `这周把${sub}课本前几章的概念、公式抄一遍，先弄懂意思再做题`,
        `先把${sub}课本例题盖住答案重做，概念不清楚就翻回去看`,
        `用一张纸把${sub}这章的公式和适用条件列出来，贴桌上每天看`
      ],8));
      acts.push(pick([
        `每天做2道最基础的题，错了当场来问我`,
        `每天固定10分钟只做基础题，做对打勾、错的写一步原因`,
        `先挑课本课后A组题，做完就对答案，别急着上难题`
      ],9));
    }else{
      acts.push(pick([
        `${sub}错题按类型重做一遍，重点看失分最多的题型`,
        `把${sub}最近两张卷子摊开，只订正重复错的那一类`,
        `${sub}错题本按「概念错/计算错/审题错」分三栏，先看概念栏`
      ],8));
      acts.push(pick([
        `每天限时练1组基础题，把会的分稳稳拿到手`,
        `每天10分钟限时练，做完自己先判分，错了标个三角`,
        `先把选择填空的基础分守住，大题分步写，能拿几分是几分`
      ],9));
    }
    const bBeh=[];
    if(hwN)bBeh.push("把欠的作业补齐");
    if(recN)bBeh.push("早读把背诵过一遍");
    if(bBeh.length)acts.push(`另外这周先${bBeh.join("、")}，把这几件小事做实。`);
    acts.push(pick([
      `每周找我面批一次，我们盯着变化调整`,
      `周三放学带一份错题来，我当面给你圈三道最该改的`,
      `有不会的当天来问，别攒到周末`
    ],12));
    const sx=an.subs.find(y=>y.sub===CHAT_SUB);
    /* 目标分直接取冲线方案该科的绝对分，与【冲线作用】同源；不用「得分率+10%/追回上次N分」——
       前者跨满分150/100科不可比，后者把历史最高分当本次目标会画饼。planP 已在上方算好。 */
    const tgtScore=planP?planP.next:(v!=null?Math.min(FULL[sub],+(v+Math.max(3,Math.round(FULL[sub]*0.06))).toFixed(1)):null);
    const tgtRank=sr!=null?Math.max(1,sr-Math.max(2,Math.round(N*0.03))):null;
    const subCore=`${sub}下次冲${tgtScore!=null?tgtScore+"分":"及格线"}${tgtRank?`、进第${tgtRank}名`:""}；`+
      (planP?`这是总分冲${an.plan.targetName}要补的${planP.gain}分。`:sx&&sx.diff<0?`先把班均差的${Math.abs(sx.diff)}分追回一半。`:`稳住优势再往上。`);
    goal=pick([
      `${subCore}老师陪你一步步补。`,
      `${subCore}我们不贪多，先做到这一条。`,
      `${subCore}按这个节奏走两周，我看得到变化。`,
      `${subCore}你肯开口问，这门课就还有得涨。`
    ],13);
  }else{
    /* 分数名次全在【成绩画像】，开场只定调 */
    good+=pick([
      `这次我们就事论事`,
      `先看好的一面`,
      `${shortEx(CUR_EXAM)}这场`,
      `把成绩摊开看`,
      `这次成绩单上`
    ],1);
    /* 分数/名次/强科细节全在【成绩画像】，开场只点一句定调，不重复报数；
       强项措辞按真实强度分级：尖子生说「保持优势」、普通人说「学得会」，不用同一套话 */
    if(goodSub){
      const strongTop=goodSub.rank!=null&&N&&goodSub.rank<=Math.max(3,Math.round(N*0.1));
      const praise=strongTop?[
        `，${goodSub.sub}班内第${goodSub.rank}，这是你的招牌，接着稳住。`,
        `，${goodSub.sub}排第${goodSub.rank}，优势摆在那，别丢。`,
        `，${goodSub.sub}是你的强项，保持住就是底气。`,
        `，${goodSub.sub}这块领先明显，接着往下走。`
      ]:[
        `，${goodSub.sub}这块撑得住，是你的底气。`,
        `，${goodSub.sub}稳住了，说明你学得会。`,
        `，${goodSub.sub}是你最可靠的一科。`,
        `，${goodSub.sub}能撑住局面，这点要肯定。`
      ];
      good+=pick(praise,2);
    }
    else good+="。";
    if(sig.hwMiss===0&&LS("g16_hw",[]).length)good+=pick([
      `本机作业记录里你都能按时交，这点做得稳。`,
      `作业这块没欠账，说明你对自己有要求。`,
      `最近作业都能交齐，这份稳定值得保留。`
    ],3);
    /* 退步/波动/后段/短板在画像里已有真实数字，问题段只留画像没写的行为信号 */
    /* 目标生口径按真实达线情况：已过线的说「守住」而非「有差距」，未过线才说差多少 */
    const tkNow=(EX().stats&&EX().stats.lineTk),bkNow=(EX().stats&&EX().stats.lineBk);
    const overTk=tkNow!=null&&s.z!=null&&s.z>=tkNow,overBk=bkNow!=null&&s.z!=null&&s.z>=bkNow;
    if(tg&&tg.yi){
      problems.push(overTk?`本一目标生，已过本一线${+(s.z-tkNow).toFixed(1)}分，接下来是稳住再往上`:`本一目标生，距本一线还差${+(tkNow-s.z).toFixed(1)}分`);
    }else if(tg&&tg.ben){
      problems.push(overBk?`本科目标生，已过本科线，接着冲本一`:`本科目标生，距本科线还差${+(bkNow-s.z).toFixed(1)}分`);
    }
    if(sig.hwMiss)problems.push(`作业记录里有${sig.hwMiss}次未交${sig.hwLast?`（最近${sig.hwLast}）`:""}`);
    if(sig.rollLeave)problems.push(`本月有${sig.rollLeave}次请假记录`);
    if(sig.disc)problems.push(`有${sig.disc}次违纪记录${sig.discLast?`（最近${sig.discLast}）`:""}`);
    if(sig.recMiss)problems.push(`抽背有${sig.recMiss}次没过`);
    if(sig.ptSum<0)problems.push(`积分累计${sig.ptSum}分，规则执行上还有反复`);
    if(!problems.length)problems.push(`成绩还可以再往上冲一冲`);
    acts.push(pick([
      `先稳住状态，每天晚自习最后20分钟复盘当天错题`,
      `先把节奏稳住：当天错题当天记，别攒成一周的糊涂账`,
      `每天留20分钟给自己对账：今天哪里丢分，为什么丢`,
      `先不急着加难题，把每天的学习闭环做完整`
    ],8));
    /* 措施目标分与【冲线方案】同源：只有方案里的科给具体目标分，
       方案外的 priority 科只给定性做法，避免一篇稿子出现两套目标分让老师学生困惑 */
    const planBySub={};(an.plan&&an.plan.picks||[]).forEach(p=>planBySub[p.sub]=p);
    an.priority.filter(Boolean).forEach((x,i)=>{
      const pp=planBySub[x.sub];
      const way=x.rate<45?"先回课本弄懂概念和例题":(x.delta!=null&&x.delta<0?"把错题按错因重做一遍":"限时练基础题保住得分");
      if(pp){
        acts.push(pick([
          `${x.sub}按「${way}」补，下次目标${pp.next}分（+${pp.gain}）`,
          `${x.sub}按方案冲到${pp.next}分：${way}，把该拿的分拿稳`,
          `${x.sub}下次冲${pp.next}分：${way}，这块是提总分最快的地方`,
          `${x.sub}连做两周：${way}，目标${pp.next}分；别贪难题`
        ],9+i));
      }else{
        /* 不在冲线方案里：不给具体目标分，只写做法 */
        acts.push(pick([
          `${x.sub}${way}，把这块慢慢补起来`,
          `${x.sub}${way}，这周把基础打实`,
          `${x.sub}按「${way}」走，不用急，先把会的做对`
        ],9+i));
      }
    });
    /* 行为信号合并成一条，避免作业/考勤/违纪/抽背各占一段 */
    const behave=[];
    if(sig.hwMiss)behave.push("补齐欠下的作业");
    if(sig.rollLeave)behave.push("按时到班，减少请假");
    if(sig.disc)behave.push("守住课堂纪律");
    if(sig.recMiss)behave.push("早读把背诵过一遍");
    if(behave.length)acts.push(`另外这周先把${behave.join("、")}做实，小事稳住了成绩才稳。`);
    if(sig.boarder)acts.push(pick([
      `住校晚自习按「补弱科30分钟＋错题20分钟」固定下来，别把整块时间刷碎`,
      `住校的整块时间别只用来赶作业，先给弱科30分钟，再复盘错题`,
      `晚自习给自己排个顺序：作业→弱科→错题，别一坐下就刷手机或发呆`
    ],14));
    acts.push(pick([
      `每周三放学找我10分钟，只盯这两件小事，下周我们对结果`,
      `这周先约一次短聊，只盯两件小事，下周我们对结果`,
      `一周给我一次反馈，哪怕只说一句「哪科还是卡」，我们就能调方向`
    ],15));
    /* 收尾压成一句：名次目标 + 冲线一句话，不重复方案里的科目详情。
       尖子生(前5%)没有「往前挪」的空间，改为守住领先；原先 tg?/ : 两分支相同是死代码 */
    const up=Math.max(2,Math.round(N*0.03));
    const isTop=s.r!=null&&s.r<=Math.max(3,Math.round(N*0.05));
    const core=isTop?`守住现在的${s.r==1?"第一":"第"+s.r}位置，`:`下次往前挪${up}名，`;
    const lineCore=an.plan&&an.plan.gap>0&&an.plan.picks.length
      ?`按方案${an.plan.picks.length}科补${an.plan.sumGain}分${an.plan.left<=0.5?"就够到"+an.plan.targetName:"先把差距压下来"}`
      :an.plan&&an.plan.gap>0
        ?`离${an.plan.targetName}还差${an.plan.gap}分，一科科慢慢追`
        :an.gapBk>0?`先冲本科线，还差${an.gapBk}分`:an.gapTk>0?`本一线还差${an.gapTk}分`:`已站上线，稳住再往上走`;
    goal=pick([
      `${core}${lineCore}，我下周看你。`,
      `${core}${lineCore}；按节奏走，变化会出来。`,
      `${core}${lineCore}；先把能拿的分拿稳，我陪你磨。`,
      `${core}${lineCore}；这一周把两件小事做实就行。`,
      `${core}${lineCore}；底子不差，差的是持续，守住每天20分钟。`
    ],7);
  }
  const who=CHAT_VIEW==='sub'?CHAT_SUB+"老师":"班主任";
  const head=pick([
    `${who}找你聊：${good}`,
    `${name}，我们聊聊${CHAT_VIEW==='sub'?CHAT_SUB:"最近这段"}：${good}`,
    `${who}今天想跟你说说：${good}`,
    `${shortEx(CUR_EXAM)}之后，${who}想跟你捋一捋：${good}`,
    `坐下来把${CHAT_VIEW==='sub'?CHAT_SUB:"这学期"}说清楚：${good}`
  ],0);
  const pl=pick([
    "但也要看清问题：","不过短板也得摆出来：","问题同样清楚：","好的说完了，问题也得认：","咱们也得面对这几件事："
  ],5);
  const al=pick([
    "建议这么做：","接下来按这几步来：","我们按这几步走：","落地动作就是这几件：","先做这几件事："
  ],6);
  const anText=CHAT_VIEW==='sub'?(()=>{
    const x=an.subs.find(y=>y.sub===CHAT_SUB),hist=examStuSubj(name,CHAT_SUB);
    if(!x)return an.text+(an.plan?an.plan.text:"");
    const tr=hist.slice(-3).map(v=>v==null?"—":v).join("→");
    const trN=hist.slice(-3).filter(v=>v!=null).length;
    let txt=`【${CHAT_SUB}画像】${x.v}分、得分率${x.rate}%${x.savg!=null?`，班均${x.savg}，${x.diff>=0?"高":"低"}${Math.abs(x.diff)}分`:""}${x.rank!=null?`，班内第${x.rank}名`:""}${x.delta!=null?`，较上次${x.delta>0?"+":""}${x.delta}分`:""}；近${trN}次${tr}。`;
    if(an.plan&&an.plan.gap>0){
      const p=an.plan.picks&&an.plan.picks.find(y=>y.sub===CHAT_SUB);
      txt+=p?`【冲线作用】这次总分距${an.plan.targetName}还差${an.plan.gap}分；${CHAT_SUB}提到${p.next}分（+${p.gain}）就能补上其中${p.gain}分，是提分路线里的一块。`:
        `【冲线作用】总分距${an.plan.targetName}还差${an.plan.gap}分，${CHAT_SUB}先把基础分守稳，就是给总分托底。`;
    }
    return txt;
  })():(an.text+(an.plan?an.plan.text:""));
  const body=`${review}${anText}${pl}${problems.join("，")}。${al}${acts.map((a,i)=>`${i+1}) ${a}`).join("；")}。${goal}`;
  return head+body;
}
function chatFill(name){
  const el=document.getElementById("chatName");if(el)el.value=name;
  chatProfileRender(name);
  const t=document.getElementById("chatText");
  const row=(typeof chatRecommend==='function')?chatRecommend().rows.find(r=>r.name===name):null;
  const draft=chatDraft(name,row);
  if(t){
    if(draft)t.value=draft;
    t.focus();autoGrow(t);
    /* 光标与滚动归到开头：手机软键盘弹起时第一眼看到稿子首句，不是尾巴 */
    try{t.setSelectionRange(0,0);}catch(e){}
    t.scrollTop=0;
    requestAnimationFrame(()=>{t.setSelectionRange(0,0);t.scrollTop=0;});
  }
  const ty=document.getElementById("chatType");
  if(ty&&draft){
    const want=(CHAT_VIEW==='sub')?"学习习惯":(row&&row.tags&&row.tags.some(x=>x[1]==='edge')?"目标激励":"学习习惯");
    for(const op of ty.options){if(op.value===want){ty.value=want;break;}}
  }
  toast(draft?"已填入姓名和谈话稿，改完点添加记录":"已填入："+name);
}
/* 谈话稿自动撑开输入框：内容多长就显示多长，不用在两行小框里来回拖滚动条。 */
function autoGrow(el){
  if(!el)return;
  /* 两遍：先按内容撑开，再等一帧重算，规避真机软键盘弹出后 scrollHeight 未刷新导致只露几行 */
  const calc=()=>{el.style.height="auto";el.style.height=Math.max(el.scrollHeight,150)+"px";};
  calc();requestAnimationFrame(calc);
  if(!el._agBound){
    el._agBound=true;
    el.addEventListener("focus",()=>{calc();setTimeout(calc,120);setTimeout(calc,350);});
    if(window.visualViewport)window.visualViewport.addEventListener("resize",()=>{if(document.activeElement===el)calc();});
    window.addEventListener("resize",()=>{if(document.activeElement===el)calc();});
  }
}
/* 谈心页成绩画像：完整搬入「一生一档」，先看成绩再谈话。
   与档案页共用 profileDetailHTML，仅图表 id 加 cp 前缀避免同屏冲突；不复制第二份代码。 */
function chatProfileHTML(name){
  const s=byN(name);
  if(!s||s.z==null||!roster().includes(name))
    return `<div class="empty" style="padding:18px 0">👆 输入或点选学生姓名，这里显示该生的一生成档：总分/名次、达本轨迹、各科明细、雷达图、本机档案</div>`;
  return `<div class="chat-pf" style="margin-top:10px">${profileDetailHTML(s,"cp")}</div>`;
}
function chatProfileRender(name){
  const box=document.getElementById('chatProfile');if(!box)return;
  CHAT_PROFILE_NAME=(name&&byN(name)&&roster().includes(name))?name:"";
  box.innerHTML=chatProfileHTML(CHAT_PROFILE_NAME);
  /* 局部 innerHTML 不走整页 refresh，须手动把本轮注册的图表画出来 */
  try{flushCharts(true);}catch(e){}
}
function chatProfileSync(){
  const el=document.getElementById('chatName');if(!el)return;
  const n=el.value.trim();
  if(n&&n!==CHAT_PROFILE_NAME&&byN(n)&&roster().includes(n))chatProfileRender(n);
}
function vChat(){
  const CH=LS("g16_chat",[]);
  const names=roster();
  let h=chatRecHTML();
  h+=`<div class="card"><h3>💬 谈心谈话记录</h3>    <div class="toolbar">
      <input class="sel" type="date" id="chatDate" value="${todayStr()}">
      <input class="sel" id="chatName" list="stul2" placeholder="学生姓名" oninput="chatProfileSync()" onchange="chatProfileSync()">
      <datalist id="stul2">${names.map(n=>`<option value="${n}">`).join("")}</datalist>
    </div>
    <div id="chatProfile">${chatProfileHTML(CHAT_PROFILE_NAME)}</div>
    <div class="toolbar">
      <select class="sel" id="chatType">${CHAT_TYPES.map(t=>`<option>${t}</option>`).join("")}</select>
      <label class="sel" style="display:flex;align-items:center;gap:6px;cursor:pointer;flex:0;min-width:96px"><input type="checkbox" id="chatFollow"> 需回访</label>
    </div>
    <textarea id="chatText" class="sel chat-input" rows="6" oninput="autoGrow(this)" onfocus="autoGrow(this)" placeholder="谈话内容摘要；点上方「谈(填稿)」会按成绩＋本机记录生成初稿，改完再添加"></textarea>
    <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="bigbtn" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700" onclick="chatAdd()">＋ 添加记录</button>
    </div>
  </div>`;
  const now=Date.now(), wk=now-7*864e5;
  const weekN=CH.filter(c=>{const t=new Date(c.date).getTime();return !isNaN(t)&&t>=wk;}).length;
  const followN=CH.filter(c=>c.follow).length;
  h+=`<div class="grid3">
    ${kpi(CH.length,"累计谈话")}
    ${kpi(weekN,"近7天")}
    ${kpi(followN,"待回访")}
  </div>`;
  h+=`<div class="card"><h3>📋 谈话记录（${CH.length}）</h3>`;
  if(!CH.length)h+=`<div class="empty">暂无谈话记录，上方添加第一条。</div>`;
  else{
    CH.slice().reverse().forEach(c=>{
      h+=`<div class="chat-item" onclick="jumpStu('${esc(c.name)}')">
        <div class="chat-top"><b>${esc(c.name)}</b> <span class="srctag">${esc(c.type)}</span>${c.follow?'<span class="badge" style="background:#fff3e0;color:#ef6c00">待回访</span>':''} <span class="chat-date">${esc(c.date)}</span><span class="chat-del" onclick="event.stopPropagation();chatDel(${c.id})">✕</span></div>
        <div class="chat-text">${esc(c.text)}</div>
      </div>`;
    });
  }
  h+=`</div>`;
  h+=`<div class="toolbar" style="margin-top:6px"><button class="act-btn" onclick="exportChat()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  return h;
}
function chatAdd(){
  const date=document.getElementById("chatDate").value||todayStr();
  const name=(document.getElementById("chatName").value||"").trim();
  const type=document.getElementById("chatType").value;
  const text=(document.getElementById("chatText").value||"").trim();
  const follow=document.getElementById("chatFollow").checked;
  if(!name){cfmNotice("请填写学生姓名");return;}
  if(!roster().includes(name)){cfmNotice("未找到该学生："+name);return;}
  if(!text){cfmNotice("请填写谈话内容");return;}
  const CH=LS("g16_chat",[]);CH.push({id:Date.now()+Math.floor(Math.random()*1e6),date,name,type,text,follow});LSset("g16_chat",CH);toast("💬 已记录");refresh();
}
async function chatDel(id){if(!await cfmWait("删除该条谈话记录？"))return;LSset("g16_chat",LS("g16_chat",[]).filter(c=>c.id!==id));refresh();}

/* ---------- 违纪记录（班级内部台账，家长版不可见；存 g16_disc） ---------- */
function vDiscipline(){
  const D=LS("g16_disc",[]);
  const names=roster();
  let h=`<div class="card"><h3>⚠️ 违纪记录登记</h3>
    <div class="toolbar">
      <input class="sel" type="date" id="discDate" value="${todayStr()}">
      <input class="sel" id="discName" list="stulD" placeholder="学生姓名">
      <datalist id="stulD">${names.map(n=>`<option value="${n}">`).join("")}</datalist>
    </div>
    <div class="toolbar">
      <select class="sel" id="discType">${DISC_TYPES.map(t=>`<option>${t}</option>`).join("")}</select>
      <select class="sel" id="discDeal">${DISC_DEALS.map(t=>`<option>${t}</option>`).join("")}</select>
    </div>
    <textarea id="discDesc" class="sel" rows="2" placeholder="违纪情况描述（如：晚自习讲话，已提醒）"></textarea>
    <div style="margin-top:8px"><button class="bigbtn" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700" onclick="discAdd()">＋ 添加记录</button></div>
  </div>`;
  const now=Date.now(),wk=now-7*864e5;
  const weekN=D.filter(d=>{const t=new Date(d.date).getTime();return !isNaN(t)&&t>=wk;}).length;
  const byType={};D.forEach(d=>{byType[d.type]=(byType[d.type]||0)+1;});
  const topType=Object.entries(byType).sort((a,b)=>b[1]-a[1])[0];
  h+=`<div class="grid3">${kpi(D.length,"累计记录")}${kpi(weekN,"近7天")}${kpi(topType?topType[1]:0,"最多："+(topType?topType[0]:"—"))}</div>`;
  h+=`<div class="card"><h3>📋 违纪台账（${D.length}）</h3>`;
  if(!D.length)h+=`<div class="empty">暂无违纪记录，这是好事。如有需要，上方添加。</div>`;
  else{
    D.slice().reverse().forEach(d=>{
      h+=`<div class="chat-item" onclick="jumpStu('${esc(d.name)}')">
        <div class="chat-top"><b>${esc(d.name)}</b> <span class="srctag" style="background:#ffebee;color:#c62828">${esc(d.type)}</span> <span class="badge" style="background:#e8f5e9;color:#2e7d32">${esc(d.deal||"")}</span> <span class="chat-date">${esc(d.date)}</span><span class="chat-del" onclick="event.stopPropagation();discDel(${d.id})">✕</span></div>
        <div class="chat-text">${esc(d.desc||"")}</div>
      </div>`;
    });
  }
  h+=`</div>`;
  h+=`<div class="toolbar" style="margin-top:6px"><button class="act-btn" onclick="exportDisc()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  return h;
}
function discAdd(){
  const date=document.getElementById("discDate").value||todayStr();
  const name=(document.getElementById("discName").value||"").trim();
  const type=document.getElementById("discType").value;
  const deal=document.getElementById("discDeal").value;
  const desc=(document.getElementById("discDesc").value||"").trim();
  if(!name){cfmNotice("请填写学生姓名");return;}
  if(!roster().includes(name)){cfmNotice("未找到该学生："+name);return;}
  const D=LS("g16_disc",[]);D.push({id:Date.now()+Math.floor(Math.random()*1e6),date,name,type,deal,desc});LSset("g16_disc",D);toast("⚠️ 违纪记录已登记");refresh();
}
async function discDel(id){if(!await cfmWait("删除该条违纪记录？"))return;LSset("g16_disc",LS("g16_disc",[]).filter(c=>c.id!==id));refresh();}
function exportDisc(){const D=LS("g16_disc",[]);const rows=[["日期","姓名","类型","处理","描述"]];D.forEach(d=>rows.push([d.date,d.name,d.type,d.deal||"",d.desc||""]));xlsxDownload(`违纪记录_${todayStr()}.xlsx`,[{name:"违纪记录",rows}]);toast("📊 违纪记录已导出");}

/* ---------- 抽背登记（仿作业：添加任务→点学生切换已背/未背，绿=已背） ---------- */
function vRecite(){
  let REC=LS("g16_recite",[]);
  const _partOn=!!(REC_AUD&&REC_AUD.length);
  const _weakOn=REC_AUD_WEAK;
  const _selSet=new Set(REC_AUD||[]);
  let h=`<div class="card"><h3>📚 抽背登记</h3>    <div class="toolbar">
      <input class="sel" id="recDate" type="date" value="${todayStr()}">
      <select class="sel" id="recSub">${SUBJ_SCORED.map(s=>`<option>${s}</option>`).join("")}</select>
      <input class="sel" id="recContent" placeholder="抽背内容，如：背诵《赤壁赋》全文" style="flex:2;min-width:160px">
      <button class="sel" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700;cursor:pointer;min-height:46px" onclick="recAdd()">＋ 添加抽背</button>
    </div>
    <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap">
      <span style="font-size:12px;color:var(--c1);font-weight:800;background:rgba(30,58,138,.08);padding:3px 10px;border-radius:999px;white-space:nowrap">面向</span>
      <div class="seg"><button id="recAudAll" class="${!_partOn&&!_weakOn?'seg-on':''}" onclick="recAudMode('all')">全班</button><button id="recAudPart" class="${_partOn&&!_weakOn?'seg-on':''}" onclick="recAudMode('part')">部分同学</button><button id="recAudWeak" class="${_weakOn?'seg-on':''}" onclick="recAudWeak()">薄弱</button></div>
      <span id="recAudCnt" style="font-size:12.5px;color:var(--c1);font-weight:700">${_weakOn?('🎯 '+((REC_AUD&&REC_AUD.length)?(REC_AUD.length+' 人'):'')):(_partOn?('已选 '+REC_AUD.length+' 人'):'')}</span>
    </div>
    <div id="recAudPicker" style="display:${_partOn||_weakOn?'block':'none'};margin-top:8px">
      <div class="note">点击学生加入 / 移出本次抽背（蓝色=已选）。也可点「薄弱」：按上方科目自动选该科薄弱生（选「其他」则选重点关注名单）。不选则默认面向全班。</div>
      <div class="hw-grid" id="recAudGrid">${roster().map(n=>`<span class="hw-chip ${_selSet.has(n)?'aud-on':''}" onclick="recAudToggle('${n}')">${n}</span>`).join('')}</div>
    </div></div>`;
  if(!REC.length) h+=`<div class="empty">暂无抽背任务，先添加一条。</div>`;
  REC.slice().reverse().forEach(it=>{
    const aud=recAudList(it);
    const done=new Set(it.done||[]);const total=aud.length, sub=aud.filter(n=>done.has(n)).length;
    h+=`<div class="card" style="padding:13px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div style="font-size:15px"><b>${esc(it.date)}</b> · ${esc(it.subject)} · ${esc(it.content)||"(无内容)"}</div>
        <div style="font-size:14px;color:${sub===total&&total?'var(--ok)':'var(--c2)'};font-weight:800;white-space:nowrap">${sub}/${total}</div>
      </div>
      ${it.audience&&it.audience.length?`<div style="font-size:11.5px;color:var(--mut);margin-top:3px">面向 ${it.audience.length} 人</div>`:''}
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="bigbtn" style="background:#e8f5e9;border-color:#43a047;color:#2e7d32" onclick="recAllDone(${it.id})">✅ 全部已背</button>
        <button class="bigbtn" style="background:#fff" onclick="recClear(${it.id})">🧹 全部未背</button>
        <button class="act-btn" onclick="recExport(${it.id})"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/></svg></span><span class="lb">导出本记录</span></button>
        <button class="bigbtn" style="background:#fff;color:#ef5350;border-color:#fecaca;flex:0;min-width:72px" onclick="recDel(${it.id})">删除</button>
      </div>
      <div class="hw-grid">`;
    aud.forEach(n=>{const on=done.has(n);h+=`<span class="hw-chip${on?" done":""}" onclick="recToggle(${it.id},'${n}')">${n}</span>`;});
    h+=`</div></div>`;
  });
  if(REC.length){
    const stat=roster().map(n=>{let j=0;REC.forEach(it=>(it.done||[]).includes(n)&&j++);return {n,j};}).sort((a,b)=>b.j-a.j);
    h+=`<div class="card"><h3>📊 学生抽背统计（共 ${REC.length} 次）</h3><div style="overflow-x:auto"><table><tr><th>姓名</th><th>已背</th><th>未背</th><th>通过率</th></tr>`;
    stat.forEach(x=>{const rate=Math.round(x.j/REC.length*100);h+=`<tr><td><b>${x.n}</b></td><td style="color:var(--ok)">${x.j}</td><td style="color:${x.j<REC.length?'var(--red)':'var(--mut)'}">${REC.length-x.j}</td><td>${rate}%</td></tr>`;});
    h+=`</table></div></div>`;
  }
  return h;
}
function recAudList(it){return (it.audience&&it.audience.length)?it.audience:roster();}
function recAudMode(m){
  REC_AUD_WEAK=false;
  const all=document.getElementById('recAudAll'),part=document.getElementById('recAudPart'),wk=document.getElementById('recAudWeak'),pk=document.getElementById('recAudPicker');
  if(wk)wk.classList.remove('seg-on');
  if(m==='all'){if(all)all.classList.add('seg-on');if(part)part.classList.remove('seg-on');if(pk)pk.style.display='none';REC_AUD=null;renderRecAudGrid();}
  else{if(all)all.classList.remove('seg-on');if(part)part.classList.add('seg-on');if(pk)pk.style.display='block';renderRecAudGrid();}
}
/* 抽背「面向」→ 薄弱：按科目自动勾选薄弱学生，仍可手动增删（逻辑同作业） */
function recAudWeak(){
  const sel=document.getElementById('recSub');
  const sub=sel?sel.value:'其他';
  const list=weakAudList(sub);
  REC_AUD=list.slice();
  REC_AUD_WEAK=true;
  const all=document.getElementById('recAudAll'),part=document.getElementById('recAudPart'),wk=document.getElementById('recAudWeak'),pk=document.getElementById('recAudPicker');
  if(all)all.classList.remove('seg-on');
  if(part)part.classList.remove('seg-on');
  if(wk)wk.classList.add('seg-on');
  if(pk)pk.style.display='block';
  renderRecAudGrid();
  const c=document.getElementById('recAudCnt');if(c)c.textContent=(sub&&sub!=='其他')?('🎯 '+sub+' 薄弱 '+list.length+' 人'):('🎯 重点关注 '+list.length+' 人');
  toast(list.length?('🎯 已选 '+((sub&&sub!=='其他')?sub+' 薄弱 ':'重点关注 ')+list.length+' 人'):'该范围暂无薄弱学生，可手动添加');
}
function recAudToggle(n){REC_AUD=REC_AUD||[];const i=REC_AUD.indexOf(n);if(i>=0)REC_AUD.splice(i,1);else REC_AUD.push(n);renderRecAudGrid();}
function renderRecAudGrid(){
  const b=document.getElementById('recAudGrid');if(!b)return;
  const sel=new Set(REC_AUD||[]);
  b.innerHTML=roster().map(n=>`<span class="hw-chip ${sel.has(n)?'aud-on':''}" onclick="recAudToggle('${n}')">${n}</span>`).join('');
  const c=document.getElementById('recAudCnt');if(c)c.textContent=(REC_AUD&&REC_AUD.length)?('已选 '+REC_AUD.length+' 人'):'';
}
function recExport(id){
  const REC=LS("g16_recite",[]);const it=REC.find(x=>x.id===id);if(!it)return;
  const aud=recAudList(it),done=new Set(it.done||[]);
  const rows=[["抽背记录导出"],["日期",it.date],["科目",it.subject],["内容",it.content||""],["面向",(it.audience&&it.audience.length)?(it.audience.length+" 人"):("全班 "+aud.length+" 人")],["已背",aud.filter(n=>done.has(n)).length+" / "+aud.length],[""]];
  rows.push(["学生姓名","状态"]);
  aud.forEach(n=>rows.push([n,done.has(n)?"已背":"未背"]));
  xlsxDownload(`抽背_${it.date}_${it.subject}.xlsx`,[{name:"抽背记录",rows}]);
  toast("📤 该次抽背记录已导出");
}
function recAdd(){const date=document.getElementById("recDate").value||todayStr();const subject=document.getElementById("recSub").value;const content=document.getElementById("recContent").value.trim();if(!content){cfmNotice("请填写抽背内容");return;}const partMode=document.getElementById("recAudPart")&&document.getElementById("recAudPart").classList.contains("seg-on");const weakMode=REC_AUD_WEAK;const audience=((partMode||weakMode)&&REC_AUD&&REC_AUD.length)?REC_AUD.slice():null;const REC=LS("g16_recite",[]);REC.push({id:Date.now()+Math.floor(Math.random()*1e6),date,subject,content,done:[],audience});REC_AUD=null;REC_AUD_WEAK=false;LSset("g16_recite",REC);toast(audience?("📚 抽背已添加 · 面向 "+audience.length+" 人"):"📚 抽背已添加");refresh();}
function recToggle(id,name){const REC=LS("g16_recite",[]);const it=REC.find(x=>x.id===id);if(!it)return;it.done=it.done||[];const i=it.done.indexOf(name);if(i>=0)it.done.splice(i,1);else it.done.push(name);LSset("g16_recite",REC);refresh();}
function recAllDone(id){const REC=LS("g16_recite",[]);const it=REC.find(x=>x.id===id);if(!it)return;it.done=recAudList(it).slice();LSset("g16_recite",REC);toast("✅ 已全部标记已背");refresh();}
function recClear(id){const REC=LS("g16_recite",[]);const it=REC.find(x=>x.id===id);if(!it)return;it.done=[];LSset("g16_recite",REC);toast("🧹 已全部标记未背");refresh();}
async function recDel(id){if(!await cfmWait("确定删除该抽背任务？"))return;LSset("g16_recite",LS("g16_recite",[]).filter(x=>x.id!==id));refresh();}

/* ---------- 备忘录（便签式随手记，本地保存） ---------- */
let MEMO_EDIT=null;
const MEMO_COLORS=['amber','blue','green','pink'];
function vMemo(){
  const LIST=LS("g16_memo",[]);
  let h=`<div class="card"><h3>📌 备忘录（${LIST.length}）</h3>    <div class="note" style="margin-bottom:8px">随手记，「保存便签」即留一条；点便签文字可<b>编辑</b>，右上可<b>置顶</b>📌、<b>换色</b>🎨、<b>删除</b>✕。</div>
    <textarea class="sel" id="memoText" rows="3" placeholder="写点什么…（如：周三下午找李明家长谈话）" style="width:100%;resize:vertical"></textarea>
    <div class="toolbar" style="margin-top:8px">
      <button class="bigbtn" style="flex:1;background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700" onclick="memoAdd()">📌 保存便签</button>
    </div>
  </div>`;
  if(!LIST.length) h+=`<div class="empty">还没有便签<br>写下第一条吧，重要的事可以置顶 + 换色标记</div>`;
  else{
    const sorted=LIST.slice().sort((a,b)=>{
      if(!!b.pin!==!!a.pin) return (b.pin?1:0)-(a.pin?1:0);
      return (b.time||0)-(a.time||0);
    });
    h+=`<div class="memo-list">`;
    sorted.forEach(m=>{
      const col=m.color||'amber';
      const ed=MEMO_EDIT===m.id;
      const ops=ed
        ? `<span class="memo-op" title="完成" onclick="memoEditSave('${m.id}')">✓</span>`
        : `<span class="memo-op" title="置顶" onclick="memoPin('${m.id}')">${m.pin?'📌':'📍'}</span><span class="memo-op" title="换色" onclick="memoCycleColor('${m.id}')">🎨</span><span class="memo-op del" title="删除" onclick="memoDel('${m.id}')">✕</span>`;
      const body=ed
        ? `<textarea class="sel memo-edit" id="memoEdit_${m.id}" onblur="memoEditSave('${m.id}')" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();this.blur()}">${esc(m.text)}</textarea>`
        : `<div class="memo-txt" onclick="memoEdit('${m.id}')">${esc(m.text)}</div>`;
      h+=`<div class="memo-item memo-${col}${m.pin?' memo-pin':''}">
        <div class="memo-top"><div class="memo-ops">${ops}</div></div>
        ${body}
        <div class="memo-foot"><span class="memo-time">${relTime(m.time)}</span></div>
      </div>`;
    });
    h+=`</div>`;
  }
  h+=`<div class="toolbar" style="margin-top:8px"><button class="act-btn" onclick="exportMemo()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  return h;
}
function memoAdd(){const t=document.getElementById("memoText").value.trim();if(!t){cfmNotice("便签内容不能为空");return;}const L=LS("g16_memo",[]);L.push({id:Date.now()+""+Math.floor(Math.random()*1e6),time:Date.now(),text:t,color:'amber',pin:false});LSset("g16_memo",L);toast("📌 已保存");refresh();}
function memoDel(id){const L=LS("g16_memo",[]).filter(m=>m.id!==id);LSset("g16_memo",L);refresh();}
function memoPin(id){const L=LS("g16_memo",[]);const m=L.find(x=>x.id===id);if(!m)return;m.pin=!m.pin;LSset("g16_memo",L);refresh();}
function memoCycleColor(id){const L=LS("g16_memo",[]);const m=L.find(x=>x.id===id);if(!m)return;const i=MEMO_COLORS.indexOf(m.color||'amber');m.color=MEMO_COLORS[(i+1)%MEMO_COLORS.length];LSset("g16_memo",L);refresh();}
function memoEdit(id){MEMO_EDIT=id;refresh();setTimeout(()=>{const ta=document.getElementById("memoEdit_"+id);if(ta){ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);}},60);}
function memoEditSave(id){const ta=document.getElementById("memoEdit_"+id);if(ta){const v=ta.value.trim();const L=LS("g16_memo",[]);const m=L.find(x=>x.id===id);if(m&&v)m.text=v;LSset("g16_memo",L);}MEMO_EDIT=null;refresh();}

/* ---------- 待办（可勾选、统计、清空已完成） ---------- */
let TODO_EDIT=null;
const TODO_PRI=['high','mid','low'];
const PRI_ORDER={'high':0,'mid':1,'low':2};
const PRI_COL={'high':'#ef4444','mid':'#f59e0b','low':'#94a3b8'};
const PRI_LBL={'high':'高','mid':'中','low':'低'};
function vTodo(){
  const L=LS("g16_todo",[]);
  const done=L.filter(t=>t.done).length, total=L.length, left=total-done;
  const pct=total?Math.round(done/total*100):0;
  const titleTail=total===0?'':(left?('剩余 '+left+' 项'):'全部完成 🎉');
  let h=`<div class="card"><h3>✅ 待办清单${titleTail?('（'+titleTail+'）'):''}</h3>    <div class="note" style="margin-bottom:8px">记下要办的事；点左侧圆圈勾选完成；点文字可<b>编辑</b>，左侧圆点可切<b>优先级</b>。</div>
    <div class="todo-add">
      <input class="sel" id="todoText" placeholder="要办的事，如：打印期中成绩分析表" onkeydown="if(event.key==='Enter')todoAdd()">
      <input class="sel" id="todoDue" type="date" title="截止日期（可留空，到期/逾期会在首页和清单里高亮）" style="flex:0 0 auto;max-width:155px;min-height:46px">
      <button class="bigbtn" style="flex:0 0 auto;padding:0 18px;background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700" onclick="todoAdd()">＋ 添加</button>
    </div>
    <div class="todo-stat"><span>已完成 ${done} / 共 ${total}</span><span class="todo-pct">${pct}%</span></div>
    <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
    ${total?`<div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 2px;gap:8px">${left?`<span class="todo-all" onclick="todoAllDone()">✓ 全部完成</span>`:""}<span class="todo-clear" onclick="todoClearDone()">🧹 清空已完成</span></div>`:""}
  </div>`;
  if(!L.length) h+=`<div class="empty">还没有待办<br>添加一条，重要的事设「高优先级」会更醒目</div>`;
  else{
    const undone=L.filter(t=>!t.done).sort((a,b)=>todoDueKey(a)-todoDueKey(b)||PRI_ORDER[a.pri||'mid']-PRI_ORDER[b.pri||'mid']||(b.time||0)-(a.time||0));
    const doneL=L.filter(t=>t.done).sort((a,b)=>(b.time||0)-(a.time||0));
    h+=`<div class="todo-list">`;
    undone.forEach(t=>{h+=todoRow(t);});
    if(doneL.length){
      h+=`<div class="todo-sep">已完成 · ${doneL.length}</div>`;
      doneL.forEach(t=>{h+=todoRow(t);});
    }
    h+=`</div>`;
  }
  h+=`<div class="toolbar" style="margin-top:8px"><button class="act-btn" onclick="exportTodo()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  return h;
}
function todoDueKey(t){return (!t.due||t.done)?2:(t.due<=todayStr()?0:1);}
function todoDueTag(t){
  if(!t.due||t.done)return '';
  const d=todayStr(),diff=Math.round((Date.parse(t.due+'T00:00:00')-Date.parse(d+'T00:00:00'))/86400000);
  if(diff<0)return `<span class="todo-due over" title="已逾期 ${-diff} 天">逾期 ${-diff} 天</span>`;
  if(diff===0)return '<span class="todo-due today">今日到期</span>';
  return `<span class="todo-due">${esc(t.due.slice(5))} 截止</span>`;
}
function todoRow(t){
  const ed=TODO_EDIT===t.id;
  const pri=t.pri||'mid';
  let left;
  if(ed){
    left=`<input class="sel todo-edit" id="todoEdit_${t.id}" value="${esc(t.text)}" onblur="todoEditBlur('${t.id}')" onkeydown="if(event.key==='Enter'){event.preventDefault();todoEditSave('${t.id}')}" onfocus="this.select()">
      <input class="sel todo-due-edit" id="todoDue_${t.id}" type="date" value="${esc(t.due||'')}" title="截止日期（可留空）" onblur="todoEditBlur('${t.id}')" onkeydown="if(event.key==='Enter')todoEditSave('${t.id}')">
      <span class="todo-del" onmousedown="event.preventDefault()" onclick="todoEditCancel('${t.id}')">✕</span>`;
  }else{
    left=`<span class="todo-check" onclick="todoToggle('${t.id}')">${t.done?'✓':''}</span>
      <span class="todo-pri" title="优先级：${PRI_LBL[pri]}（点击切换）" onclick="todoCyclePri('${t.id}')" style="background:${PRI_COL[pri]}"></span>
      <span class="todo-text" onclick="todoEdit('${t.id}')">${esc(t.text)}</span>
      ${todoDueTag(t)}
      <span class="todo-del" onclick="event.stopPropagation();todoDel('${t.id}')">✕</span>`;
  }
  return `<div class="todo-item ${t.done?'done':''} pri-${pri}" data-todo="${t.id}">${left}</div>`;
}
function todoAdd(){const t=document.getElementById("todoText").value.trim();if(!t){cfmNotice("待办内容不能为空");return;}const e=document.getElementById("todoDue"),due=e?e.value:"";const L=LS("g16_todo",[]);L.push({id:Date.now()+""+Math.floor(Math.random()*1e6),done:false,text:t,due:due||"",time:Date.now(),pri:'mid'});LSset("g16_todo",L);toast("✅ 已添加");refresh();}

/* ---------- 数据备份与恢复 ---------- */
function vBackup(){
  const isImp=!!LS("g16_data",null);
  let h=`<div class="card" style="background:linear-gradient(135deg,#eef2ff,#e0f2fe)">
    <h3>📥 导入成绩数据</h3>
    <div class="note" style="margin-bottom:10px">把成绩单（<b>Excel(.xlsx)</b> 或 <b>CSV</b>）直接导入，自动解析姓名/各科成绩，生成可与内置数据并列的考试，并<b>存到本设备</b>；下次打开自动加载，无需重新联网。<b>完整数据包(JSON)</b> 可整体替换（适合从电脑批量更新）。</div>
    <div class="toolbar">
      <label class="act-btn imp"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M5 3h14"/></svg></span><span class="lb">📊 导入成绩表(Excel/CSV)</span><input type="file" accept=".csv,.xlsx,.xls,text/csv" style="display:none" onchange="importSheetFile(this)"></label>
      <label class="act-btn imp"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M5 3h14"/></svg></span><span class="lb">📦 导入数据包(JSON)</span><input type="file" accept="application/json,.json" style="display:none" onchange="importDataJson(this)"></label>
    </div>
    ${isImp?`<div class="note" style="margin-top:8px;color:#9a3412">⚠ 当前已加载<b>导入数据</b>，将覆盖内置数据。如需回到内置数据：<span class="lb" onclick="resetImported()">恢复内置数据</span></div>`:`<div class="note" style="margin-top:8px">未导入过数据，当前为内置数据。</div>`}
  </div>`;
  h+=`<div class="card" style="background:linear-gradient(135deg,#f8fafc,#eef2f7)">
    <h3>🗄 数据备份与恢复</h3>
    <div class="note" style="margin-bottom:10px"><b>平时</b>点「导出Excel」生成可打印归档的班级数据表（9个工作表）；<b>换手机或怕丢数据</b>先「导出备份(JSON)」存一份，在新设备「恢复」即可全部迁回。</div>
    <div class="toolbar">
      <button class="act-btn" onclick="exportExcel()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button>
      <button class="act-btn" onclick="exportJsonBackup()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出备份(JSON)</span></button>
      <label class="act-btn imp"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M5 3h14"/></svg></span><span class="lb">恢复</span><input type="file" accept="application/json" style="display:none" onchange="importBackup(this)"></label>
    </div>
    <div class="note" style="margin-top:10px">📌 所有数据只存在本设备浏览器里，不上传服务器；建议每月导出一份 JSON 备份存在微信/网盘里。</div>
  </div>`;
  return h;
}
function todoToggle(id){const L=LS("g16_todo",[]);const it=L.find(x=>x.id===id);if(!it)return;it.done=!it.done;LSset("g16_todo",L);refresh();}
function todoDel(id){const L=LS("g16_todo",[]).filter(x=>x.id!==id);LSset("g16_todo",L);refresh();}
async function todoClearDone(){if(!await cfmWait("确定清空所有已完成的待办？"))return;LSset("g16_todo",LS("g16_todo",[]).filter(x=>!x.done));refresh();}
function todoAllDone(){LSset("g16_todo",LS("g16_todo",[]).map(t=>({...t,done:true})));toast("✅ 已全部标记完成");refresh();}
function todoCyclePri(id){const L=LS("g16_todo",[]);const t=L.find(x=>x.id===id);if(!t)return;const i=TODO_PRI.indexOf(t.pri||'mid');t.pri=TODO_PRI[(i+1)%TODO_PRI.length];LSset("g16_todo",L);refresh();}
function todoEdit(id){TODO_EDIT=id;refresh();setTimeout(()=>{const e=document.getElementById("todoEdit_"+id);if(e){e.focus();e.select();}},60);}
function todoEditSave(id){const e=document.getElementById("todoEdit_"+id),de=document.getElementById("todoDue_"+id);const v=e?e.value.trim():"";const L=LS("g16_todo",[]);const t=L.find(x=>x.id===id);if(t&&v){t.text=v;if(de)t.due=de.value||"";LSset("g16_todo",L);}TODO_EDIT=null;refresh();}
/* 编辑态在文字与截止日之间切换焦点时不误保存：等 80ms 看焦点是否还在本行 */
function todoEditBlur(id){setTimeout(()=>{const row=document.querySelector('.todo-item[data-todo="'+id+'"]');if(row&&row.contains(document.activeElement))return;if(TODO_EDIT===id)todoEditSave(id);},80);}
function todoEditCancel(id){TODO_EDIT=null;refresh();}

/* ---------- 随机点名（按座区/性别/目标生筛选，可设不重复，一次抽 1~3 人） ---------- */
let RAND_DRAWN=new Set(); let RAND_NOREP=LS("g16_rand_norep",true)!==false;
let RAND_COND=Object.assign({zone:"all",sex:"all",tgt:"all",num:1},LS("g16_rand_cond",{}));
const RAND_ZONES=[["all","全部座区"],["left","左区 1-3列"],["center","中区 4-6列"],["right","右区 7-9列"],["front","前排 1-2排"],["mid","中排 3-5排"],["back","后排 6-7排"],["podium","讲台前座"]];
function randPool(){
  const st=seatData(),pos={};
  st.rows.forEach((r,ri)=>r.slice(1).forEach((n,ci)=>{if(n&&n!=="空座")pos[n]={row:ri,col:ci+1};}));
  st.front.forEach(n=>pos[n]={row:-1,col:0});
  const tgtSet=new Set(tgtBase().map(x=>typeof x==="string"?x:x.n));
  const z=RAND_COND.zone;
  return roster().filter(n=>{
    const p=pos[n]||{row:99,col:0};
    if(z==="left"&&!(p.col>=1&&p.col<=3))return false;
    if(z==="center"&&!(p.col>=4&&p.col<=6))return false;
    if(z==="right"&&!(p.col>=7&&p.col<=9))return false;
    if(z==="front"&&!(p.row>=5))return false;
    if(z==="mid"&&!(p.row>=2&&p.row<=4))return false;
    if(z==="back"&&!(p.row>=0&&p.row<=1))return false;
    if(z==="podium"&&p.row!==-1)return false;
    if(RAND_COND.sex!=="all"&&genderOf(n)!==RAND_COND.sex)return false;
    if(RAND_COND.tgt==="yes"&&!tgtSet.has(n))return false;
    if(RAND_COND.tgt==="no"&&tgtSet.has(n))return false;
    return true;
  });
}
function randSetCond(k,v){RAND_COND[k]=(k==="num"?Math.max(1,Math.min(3,parseInt(v,10)||1)):v);LSset("g16_rand_cond",RAND_COND);refresh();}
function vRandomRoll(){
  const names=roster(),pool=randPool();
  const opt=(arr,cur)=>arr.map(([v,l])=>`<option value="${esc(v)}"${v===cur?" selected":""}>${esc(l)}</option>`).join("");
  let h=`<div class="card" style="text-align:center;padding:22px 14px">
    <div style="font-size:22px;margin-bottom:4px">🎲</div>
    <div style="font-size:15px;font-weight:800;margin-bottom:4px">随机点名</div>
    <div style="font-size:13px;color:var(--mut);margin-bottom:6px">可按座区 / 性别 / 目标生筛后再抽，支持一次抽 1~3 人</div>
    <div class="rand-cond">
      <label>座区<select class="sel" onchange="randSetCond('zone',this.value)">${opt(RAND_ZONES,RAND_COND.zone)}</select></label>
      <label>性别<select class="sel" onchange="randSetCond('sex',this.value)">${opt([["all","不限"],["f","女"],["m","男"]],RAND_COND.sex)}</select></label>
      <label>目标生<select class="sel" onchange="randSetCond('tgt',this.value)">${opt([["all","全部"],["yes","仅目标生"],["no","非目标生"]],RAND_COND.tgt)}</select></label>
      <label>一次抽取<select class="sel" onchange="randSetCond('num',this.value)">${opt([["1","1 人"],["2","2 人"],["3","3 人"]],String(RAND_COND.num))}</select></label>
    </div>
    <div class="note" style="margin:0 0 12px">符合条件 <b style="color:var(--c1)">${pool.length}</b> 人${RAND_NOREP?' · 其中本轮未抽 '+pool.filter(n=>!RAND_DRAWN.has(n)).length+' 人':''} · 全班 ${names.length} 人</div>
    <button class="bigbtn" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:800;font-size:18px;min-height:62px;width:100%" onclick="randDraw()">🎲 开始随机点名</button>
    <div style="margin-top:14px;display:flex;gap:8px;align-items:center;justify-content:center;font-size:13px">
      <label style="display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" id="randNoRep" ${RAND_NOREP?"checked":""} onchange="RAND_NOREP=this.checked;LSset('g16_rand_norep',RAND_NOREP);RAND_DRAWN.clear();refresh()" style="accent-color:var(--c1)"> 不重复（抽过的本轮不再抽）</label>
    </div>
    <div style="margin-top:10px;font-size:13px;color:var(--mut)">本轮已抽 <b style="color:var(--c1)">${RAND_DRAWN.size}</b> 人次</div>
  </div>`;
  if(RAND_DRAWN.size){
    h+=`<div class="card"><h3>📋 本轮已抽名单</h3><div class="rand-list" style="display:flex;flex-wrap:wrap;gap:6px">`;
    RAND_DRAWN.forEach(n=>{h+=`<span class="chip" style="background:#eef2ff;border-color:#c7d2fe;color:#3b4cca" onclick="jumpStu('${n}')">${n}</span>`;});
    h+=`</div><div style="margin-top:10px"><button class="sel" style="background:#fff;border:1.5px solid #e2e8f0;cursor:pointer;min-height:42px" onclick="RAND_DRAWN.clear();refresh()">🔄 重置本轮</button></div></div>`;
  }
  h+=`<div class="toolbar" style="margin-top:6px"><button class="act-btn" onclick="exportRandRoll()"><span class="ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg></span><span class="lb">导出Excel</span></button></div>`;
  return h;
}
function randDraw(){
  const mask0=document.getElementById("randMask");
  if(mask0&&mask0.classList.contains("show")&&mask0._stop)return;   /* 防重入：滚动中再点会叠加 interval 并抽出两人 */
  const num=Math.max(1,Math.min(3,RAND_COND.num||1));
  let pool=randPool();
  if(!pool.length){cfmNotice("当前筛选条件下没有可抽的学生，请放宽条件");return;}
  if(RAND_NOREP){
    pool=pool.filter(n=>!RAND_DRAWN.has(n));
    if(!pool.length){RAND_DRAWN.clear();pool=randPool();toast("🔄 已全部抽完，开始新的一轮");}
    if(pool.length<num){cfmNotice(`当前只剩 ${pool.length} 人未抽，少于要抽的 ${num} 人`);return;}
  }
  const mask=document.getElementById("randMask");
  const nmEl=document.getElementById("randName");
  const subEl=document.getElementById("randSub");
  mask.classList.add("show");nmEl.classList.remove("pop","multi");subEl.textContent="随机抽取中…";
  let tick=setInterval(()=>{nmEl.textContent=pool[Math.floor(Math.random()*pool.length)];},60);
  const stop=setTimeout(()=>{
    clearInterval(tick);
    const cp=pool.slice(),picks=[];
    for(let i=0;i<num&&cp.length;i++){const j=Math.floor(Math.random()*cp.length);picks.push(cp.splice(j,1)[0]);}
    nmEl.textContent=picks.join("、");if(picks.length>1)nmEl.classList.add("multi");
    nmEl.classList.add("pop");
    subEl.textContent=`已抽到 ${RAND_DRAWN.size+picks.length} 人次`;
    picks.forEach(n=>RAND_DRAWN.add(n));
    refresh();
  },1500);
  mask._tick=tick;mask._stop=stop;
}
function randClose(){const mask=document.getElementById("randMask");clearInterval(mask._tick);clearTimeout(mask._stop);mask._tick=null;mask._stop=null;mask.classList.remove("show");}

/* ---------- 早读之星：读书声音响亮(表扬+2)/偏小(提醒−2)，名字上墙大屏展示 ----------
   数据：g16_read = { [date]: { good:[{n,t}], weak:[{n,t}] } }，按天存、当天每生仅一状态。
   积分：每条早读流水 hwId="rd:<date>:<name>"，切换状态先撤旧流水再记新流水，净值始终正确。
   点选区照搬座位表 3-3-3 走道 + 讲台前2人（seatData），每格 👍|名字|👎 仿作业按钮；搜索高亮。
   展示板常驻页面顶部；点「全屏展示」进投屏层（展板+控制按钮+紧凑点选条，节约地方）。
   同步：复用看板口令，早读专用 topic=口令+"_rd"，发全量名单(retain)，多端展板秒同步；
        收到远端只更新展板/点选高亮、不重复记积分（积分只在操作端记），用 sender 标识防回环。 */
let RD_DATE=todayStr(), RD_TODAY=RD_DATE, RD_DATE_PINNED=false;  /* 跨天检测：记住加载日；用户手动选日期后 pin 住不再自动跳 */
let RD_SEARCH="";
let RD_SENDER="rd"+Date.now()+Math.floor(Math.random()*1e6);  /* 本端标识，防自己发的消息回环 */
let RD_LAST_SYNC=0;                                            /* 最近一次远端同步时间戳 */
/* 早读专用固定 topic（不依赖口令）：手机/电脑打开工作台即自动连同一公共通道，点完秒同步。
   ⚠️ 班级隔离：topic 名含 g16，8班由 apply_class_tokens 自动换成 g8，两班互不串。 */
const RD_MQTT_TOPIC="g16_workbench_read_v1";
const PT_MQTT_TOPIC="g16_workbench_pt_v1";   /* 积分流水专用 topic（同上，8班自动换 g8_） */
let RD_conns=[], RD_pubOnReady=false, RD_pubTimer=null, RD_rePubTimer=null;
/* Lamport 逻辑时钟（持久化于 g16_read_clk）：本机每次点选取 max(now, 上次+1)，收到远端取 max。
   根因备忘：早读走双 broker 并行 retain，某条线路半死/晚重连时重放的旧 retain 是「整日旧快照」，
   没有逻辑时钟会无条件覆盖本机更新的名单 → 一体机点完过一会（连接重连重放 retain）整日被清空。
   有了时钟+逐生操作合并（见 RD_dayOps/RD_mergeDay），旧快照/旧记录永远赢不了新记录。 */
let RD_CLK=0;
function RD_clk(){if(!RD_CLK){RD_CLK=Number(LS("g16_read_clk",0))||0;}return RD_CLK;}
function RD_clkTick(){const t=Math.max(Date.now(),RD_clk()+1);RD_CLK=t;try{LSset("g16_read_clk",t);}catch(e){}return t;}
function RD_clkSee(t){t=Number(t)||0;if(t>RD_clk()){RD_CLK=t;try{LSset("g16_read_clk",t);}catch(e){}}}
/* 订阅两个 topic：早读名单 + 积分流水（共用一组双线路连接） */
function RD_subPacket(){
  var topics=[RD_MQTT_TOPIC,PT_MQTT_TOPIC],body=[0,topics.length];
  topics.forEach(function(t){var a=SYNC_u(t);var pl=[(a.length>>8)&255,a.length&255].concat(a);pl.push(0);body=body.concat(pl);});
  return new Uint8Array([130].concat(SYNC_v(body.length),body));
}
function RD_anyReady(){for(var i=0;i<RD_conns.length;i++){if(RD_conns[i].ready)return true;}return false;}
/* 断线重连指数退避：3→6→12→24→30s 上限，连通即重置；断网/弱网时双线路不再每 3 秒狂重连，省电也稳 */
function RD_retry(cn){
  cn.backoff=Math.min(30000,(cn.backoff||1500)*2);
  if(cn.timer)clearTimeout(cn.timer);
  cn.timer=setTimeout(()=>RD_openConn(cn),cn.backoff);
}
function RD_openConn(cn){
  if(cn.ping){clearInterval(cn.ping);cn.ping=null;}
  try{
    var ws=new WebSocket(cn.cfg.url,["mqtt"]);cn.ws=ws;ws.binaryType="arraybuffer";cn.ready=false;cn.waitingPong=0;
    ws.onopen=function(){
      cn.backoff=0;
      ws.send(SYNC_C());  /* CONNECT（clientId 随机，避免多端互踢） */
      /* 心跳：MQTT keepalive=60s，但本端此前从不发 PINGREQ → 空闲约 90s 被 broker 判超时踢下线，
         3s 后又重连并重放该 broker 可能过期的 retain。每 18s 发 PINGREQ；9s 没 PINGRESP 判半死线路立即重连。 */
      if(cn.ping)clearInterval(cn.ping);
      cn.ping=setInterval(function(){
        try{
          if(!cn.ws||cn.ws.readyState!==1)return;
          if(cn.waitingPong&&Date.now()-cn.waitingPong>9000){
            var dead=cn.ws;cn.ws=null;cn.ready=false;
            try{dead.close();}catch(e){}
            RD_syncBadge();RD_openConn(cn);return;
          }
          cn.waitingPong=Date.now();cn.ws.send(new Uint8Array([0xC0,0]));
        }catch(e){}
      },18000);
    };
    ws.onmessage=function(ev){
      var buf=new Uint8Array(ev.data),t=buf[0]>>4;
      if(t===2){cn.waitingPong=0;ws.send(RD_subPacket());cn.ready=true;RD_syncBadge();
        /* 待发队列延后 600ms：先让刚订阅到的 retain 合并进本机，避免拿缺数据的本机快照覆盖别端/别的 broker */
        if(RD_pubOnReady&&!RD_pubTimer){RD_pubTimer=setTimeout(function(){RD_pubTimer=null;if(RD_pubOnReady){RD_pubOnReady=false;RD_publish();}},600);}
        /* 积分离线待发队列：与 RD 同样延后 600ms 先合并 retain，再补发本机离线期间的流水 */
        if(PT_pubOnReady&&!PT_pubTimer){PT_pubTimer=setTimeout(function(){PT_pubTimer=null;if(PT_pubOnReady)PT_publishNow();},600);}
      }
      else if(t===13){cn.waitingPong=0;}   /* PINGRESP：线路活着 */
      else if(t===3){try{var p=SYNC_parsePublish(buf);
        if(p.topic===RD_MQTT_TOPIC){var o={};try{o=JSON.parse(p.payload)||{};}catch(e){}RD_onSyncMsg(o);}
        else if(p.topic===PT_MQTT_TOPIC){var q={};try{q=JSON.parse(p.payload)||{};}catch(e){}PT_onSyncMsg(q);}
      }catch(e){}}
    };
    ws.onclose=function(){if(cn.ws!==ws)return;cn.ready=false;if(cn.ping){clearInterval(cn.ping);cn.ping=null;}RD_syncBadge();RD_retry(cn);};
    ws.onerror=function(){try{ws.close();}catch(e){}};
  }catch(e){RD_retry(cn);}
}
function RD_mqttConnect(){if(RD_conns.length)return;SYNC_BROKERS.forEach(b=>{var cn={cfg:b,ws:null,ready:false,timer:null};RD_conns.push(cn);RD_openConn(cn);});}
/* 回前台自愈：已连线路重发 SUBSCRIBE（MQTT 对重复订阅会再推一次 retained → 拉到最新名单，两端对齐）；
   半死/断开的线路立即重连。只拉不推：retain 为准，避免旧页面覆盖别端的新状态。 */
function RD_rewake(){
  if(!RD_conns.length){RD_mqttConnect();return;}
  RD_conns.forEach(cn=>{
    try{
      if(cn.ws&&cn.ws.readyState===1){ cn.ws.send(RD_subPacket()); }
      else if(!cn.ws||cn.ws.readyState>1){ if(cn.timer)clearTimeout(cn.timer); RD_openConn(cn); }
    }catch(e){}
  });
  RD_syncBadge();
}
/* 本日状态拆成逐生操作集：活跃 good/weak 各带时间戳 t；撤下的记入 gone 墓碑（同带 t），整日清空记 clr。
   合并规则：同一学生取 t 最大的一条；t<=clr 的作废。各端/两个 broker 反复交错也只会收敛，不会把新记录抹掉。 */
function RD_dayOps(day){
  const m={},clr=Number(day&&day.clr)||0;
  const put=(n,k,t)=>{n=String(n);t=Number(t)||0;if(!m[n]||t>=m[n].t)m[n]={n:n,k:k,t:t};};
  ((day&&day.good)||[]).forEach(x=>{if(x&&x.n)put(x.n,"good",x.t);});
  ((day&&day.weak)||[]).forEach(x=>{if(x&&x.n)put(x.n,"weak",x.t);});
  const gone=(day&&day.gone)||{};Object.keys(gone).forEach(n=>put(n,"",gone[n]));
  return Object.keys(m).map(n=>m[n]).filter(o=>o.t>clr);
}
function RD_mergeDay(day,ops,clr){
  clr=Number(clr)||0;
  const m={};
  RD_dayOps(day).forEach(o=>{m[o.n]={n:o.n,k:o.k,t:o.t};});
  (ops||[]).forEach(o=>{ if(!o||typeof o.n!=="string")return;
    const t=Number(o.t)||0,k=(o.k==="good"||o.k==="weak")?o.k:"";
    if(!m[o.n]||t>m[o.n].t)m[o.n]={n:o.n,k:k,t:t};
  });
  const nc=Math.max(Number(day&&day.clr)||0,clr),good=[],weak=[],gone={};
  Object.keys(m).forEach(n=>{const o=m[n];if(o.t<=nc)return;
    if(o.k==="good")good.push({n:o.n,t:o.t});else if(o.k==="weak")weak.push({n:o.n,t:o.t});else gone[o.n]=o.t;});
  good.sort((a,b)=>a.t-b.t);weak.sort((a,b)=>a.t-b.t);
  return {good:good,weak:weak,gone:gone,clr:nc};
}
function RD_pubDebounced(){if(RD_rePubTimer)return;RD_rePubTimer=setTimeout(()=>{RD_rePubTimer=null;if(RD_anyReady())RD_publish();},250);}
/* 发布全量当天状态（retain）：v2 携带逐生操作 ops(含时间戳) + 逻辑时钟 ts + 清空时间 clr；
   仍保留 good/weak 纯名单，旧版页面也能读懂（向后兼容）。 */
function RD_publish(){
  if(!RD_anyReady()){RD_pubOnReady=true;RD_mqttConnect();RD_syncBadge();return false;}
  const day=rdDay();
  const ops=RD_dayOps(day).map(o=>({n:o.n,k:o.k,t:o.t}));
  const payload={app:"rd",v:2,sender:RD_SENDER,date:RD_DATE,ts:RD_clk(),clr:Number(day.clr)||0,
    good:day.good.map(x=>x.n),weak:day.weak.map(x=>x.n),ops:ops};
  const pkt=SYNC_P(payload,true,RD_MQTT_TOPIC);let n=0;
  RD_conns.forEach(cn=>{if(cn.ready&&cn.ws&&cn.ws.readyState===1){try{cn.ws.send(pkt);n++;}catch(e){}}});
  if(n)RD_pubOnReady=false;
  RD_syncBadge(n?"已同步":"同步失败");
  return n>0;
}
/* 收到早读 topic 消息：只覆盖当天展示数据 + 刷新展板/点选高亮，不写积分、不再广播（防回环）。 */
function RD_onSyncMsg(o){
  if(!o||o.app!=="rd"||!o.date||o.sender===RD_SENDER)return;
  const all=LS("g16_read",{}),d=o.date,t0=Date.now();
  const day=all[d]||{};
  day.good=day.good||[];day.weak=day.weak||[];day.gone=day.gone||{};day.clr=Number(day.clr)||0;
  const rts=Number(o.ts)||0;
  if(rts>0)RD_clkSee(rts);
  let merged,remoteOps,remoteClr=0;
  if(Array.isArray(o.ops)){
    /* v2：逐生合并（同一学生取时间戳最大的一条），不丢本机/别端的较新记录；旧 retain 重放也不会清空 */
    remoteOps=o.ops;remoteClr=Number(o.clr)||0;
    remoteOps.forEach(x=>{if(x&&Number(x.t)>0)RD_clkSee(x.t);});
    merged=RD_mergeDay(day,remoteOps,remoteClr);
  }else{
    /* 兼容旧版(v1)整日快照：仅当它不比本地所知更新时才替换，防旧 broker 的旧 retain 抹掉新名单 */
    let lmax=day.clr;
    RD_dayOps(day).forEach(x=>{if(x.t>lmax)lmax=x.t;});
    if(rts&&rts<lmax)return;   /* 比本机已知更旧的快照直接忽略 */
    const t=rts||t0;
    const g=(o.good||[]).filter(n=>typeof n==="string"),w=(o.weak||[]).filter(n=>typeof n==="string");
    merged={good:g.map(n=>({n:n,t:t})),weak:w.map(n=>({n:n,t:t})),gone:{},clr:(g.length+w.length)?0:t};
    remoteOps=[];remoteClr=merged.clr;
  }
  all[d]=merged;
  LSset("g16_read",all);RD_LAST_SYNC=t0;
  /* 只刷展示相关 DOM，不碰积分页；逐格更新不重建点选区(保住手机横向滚动位置，点完不跳回最左) */
  rdPatchAll();
  /* 合并后若本机仍有对端/该 broker 缺失的较新记录（离线点选，或另一线路曾半死丢发布），补发一次让各端与两条线路的 retain 收敛 */
  if(d===RD_DATE&&RD_anyReady()){
    const remoteSet={};
    (remoteOps||[]).forEach(x=>{if(x&&typeof x.n==="string")remoteSet[x.n+":"+x.k+":"+(Number(x.t)||0)]=1;});
    let extra=merged.clr>(Number(remoteClr)||0);
    if(!extra){const lo=RD_dayOps(merged);for(let i=0;i<lo.length;i++){if(!remoteSet[lo[i].n+":"+lo[i].k+":"+lo[i].t]){extra=true;break;}}}
    if(extra)RD_pubDebounced();
  }
}
/* 同步状态角标：早读页顶栏 + 全屏层顶栏 */
function RD_syncBadge(txt){
  const conn=typeof RD_anyReady==="function"?RD_anyReady():false;
  const label=txt||(conn?(RD_LAST_SYNC?"已同步·实时":"已连接·实时同步"):"未连接·仅本机");
  const cls=conn?"ok":"";
  [document.getElementById("rdSyncBadge"),document.getElementById("rdmSync")].forEach(el=>{
    if(!el)return;el.className=(el.id==="rdmSync"?"rdm-sync":"rd-sync-badge")+(cls?" "+cls:"");
    el.textContent=(el.id==="rdmSync"?(conn?"📡 ":"📴 "):"")+label;
  });
}
/* 早读历史裁剪：g16_read 按日期存，仅保留最近 90 天，防止长期使用后本地存储无限增长。
   只删整日的旧 key，不影响当天展示/逻辑时钟/逐生墓碑；远端 retain 只推当天，不会重放历史日期。
   注意：积分流水 g16_pt 是账本（总分=流水求和、云端按 id 合并），裁剪会改总分且被云端回填，故不裁。 */
const RD_KEEP_DAYS=90;
function rdPrune(){
  try{
    const all=LS("g16_read",{});
    const keys=Object.keys(all).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    if(keys.length<=RD_KEEP_DAYS)return 0;
    const cut=keys.slice(0,keys.length-RD_KEEP_DAYS);
    cut.forEach(k=>delete all[k]);
    LSset("g16_read",all);   /* g16_read 写入不触发 PT_publish，安全 */
    return cut.length;
  }catch(e){return 0;}
}
function rdDay(d){const all=LS("g16_read",{});const day=all[d||RD_DATE]||{};day.good=day.good||[];day.weak=day.weak||[];day.gone=day.gone||{};day.clr=Number(day.clr)||0;return day;}
function rdStateOf(name,d){const day=rdDay(d);if(day.good.some(x=>x.n===name))return"good";if(day.weak.some(x=>x.n===name))return"weak";return"";}
function rdStateCount(){const day=rdDay();return {good:day.good.length,weak:day.weak.length};}
/* 点选：再点同一类=取消；good↔weak 直接切换。积分增量同步，局部重绘不整页刷新。 */
function rdMark(name,kind){
  if(RD_CLEAR_UNDO){RD_CLEAR_UNDO=null;rdUndoHide();}   /* 清空后又点名 → 撤销失效，避免旧快照盖掉新操作 */
  /* 防真机点击跳回最左：点选前快照早读横滑容器 scrollLeft，rdPatch 后双 rAF 恢复。
     iOS/微信点击时浏览器会把被点元素 scrollIntoView，连带把横向容器 scrollLeft 重置到最左。 */
  const _rds=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
  const _rdSl=_rds.map(el=>el.scrollLeft);
  const all=LS("g16_read",{}), day=all[RD_DATE]||{};
  day.good=day.good||[];day.weak=day.weak||[];day.gone=day.gone||{};day.clr=Number(day.clr)||0;
  const cur=rdStateOf(name), next=(cur===kind)?"":kind;
  const t=RD_clkTick();   /* Lamport 时钟：本机每次点选唯一且递增，云端合并按它判新旧 */
  day.good=day.good.filter(x=>x.n!==name);day.weak=day.weak.filter(x=>x.n!==name);
  if(next){day[next].push({n:name,t:t});delete day.gone[name];}
  else{day.gone[name]=t;}   /* 撤下也留时间戳墓碑：别端旧状态合并时不会把它复活 */
  all[RD_DATE]=day;LSset("g16_read",all);
  const key="rd:"+RD_DATE+":"+name;
  const oldPT=LS("g16_pt",[]);
  oldPT.filter(e=>e.hwId===key).forEach(e=>PT_markDel(e.id));  /* 旧早读流水登记删除墓碑，供对端同步撤销 */
  const PT=oldPT.filter(e=>e.hwId!==key);   /* 撤销该生当天旧早读流水 */
  if(next==="good")PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name,delta:2,reason:"早读声音响亮",source:"praise",hwId:key});
  else if(next==="weak")PT.push({id:Date.now()+Math.floor(Math.random()*1e6),t:Date.now(),name,delta:-2,reason:"早读声音偏小",source:"critic",hwId:key});
  LSset("g16_pt",PT);
  rdPatch(name);  /* 局部更新单格，不重建座位表 DOM（保住手机横向滚动位置、消除乱动） */
  RD_publish();   /* 全量名单推到大屏/手机，秒同步 */
  /* 积分流水由 LSset 拦截 g16_pt 自动 PT_publish，无需在此重复 */
  /* 点击后浏览器 scrollIntoView 会把横滑容器拉回最左，双 rAF 恢复快照位置（真机跳回最左根治） */
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const now=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
    now.forEach((el,i)=>{if(_rdSl[i]!=null){try{el.scrollLeft=_rdSl[i];}catch(e){}}});
  }));
}
/* 单格局部更新：只切被点学生的格/chip class + 展示板 + 统计，不重建整块座位表（手机点击不乱动）。
   全量重建仍保留 rdRepaint，供切日期/清空/远端同步等"整片变"场景使用。 */
function rdPatch(name){
  const st=rdStateOf(name);
  document.querySelectorAll('#rdPick .rd-seat[data-n]').forEach(el=>{
    if(el.getAttribute("data-n")===name){el.classList.remove("good","weak");if(st)el.classList.add(st);}
  });
  document.querySelectorAll('#rdmPick .rdm-chip[data-n]').forEach(el=>{
    if(el.getAttribute("data-n")===name){el.classList.remove("good","weak");if(st)el.classList.add(st);}
  });
  const board=document.getElementById("rdBoard");if(board)board.innerHTML=rdBoardHTML();
  const mboard=document.getElementById("rdmBoard");if(mboard)mboard.innerHTML=rdBoardHTML();
  const c=rdStateCount(),g=document.getElementById("rdGoodN"),w=document.getElementById("rdWeakN");
  if(g)g.textContent=c.good;if(w)w.textContent=c.weak;
  const ps=document.getElementById("rdmPickStat");if(ps)ps.textContent=`响亮${c.good}·偏小${c.weak}`;
  renderTabBadges();
}
/* 远端同步专用：逐格更新所有点选格/chip 状态，绝不重建点选区容器（保住手机横向 scrollLeft，
   否则手机点完收到回环/retain 同步就跳回最左）。仅展示板需整体重建（名单变化，且它在顶部不横滑）。 */
function rdPatchAll(){
  const _rds=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
  const _rdSl=_rds.map(el=>el.scrollLeft);
  document.querySelectorAll('#rdPick .rd-seat[data-n]').forEach(el=>{
    const s=rdStateOf(el.getAttribute("data-n"));el.classList.remove("good","weak");if(s)el.classList.add(s);
  });
  document.querySelectorAll('#rdmPick .rdm-chip[data-n]').forEach(el=>{
    const s=rdStateOf(el.getAttribute("data-n"));el.classList.remove("good","weak");if(s)el.classList.add(s);
  });
  const board=document.getElementById("rdBoard");if(board)board.innerHTML=rdBoardHTML();
  const mboard=document.getElementById("rdmBoard");if(mboard)mboard.innerHTML=rdBoardHTML();
  const c=rdStateCount(),g=document.getElementById("rdGoodN"),w=document.getElementById("rdWeakN");
  if(g)g.textContent=c.good;if(w)w.textContent=c.weak;
  const ps=document.getElementById("rdmPickStat");if(ps)ps.textContent=`响亮${c.good}·偏小${c.weak}`;
  RD_syncBadge("已同步");
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const now=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
    now.forEach((el,i)=>{if(_rdSl[i]!=null){try{el.scrollLeft=_rdSl[i];}catch(e){}}});
  }));
}
/* 局部重绘：座位点选区 + 展示板 + 统计 + 全屏层，不重建整页，消除抖动 */
function rdRepaint(){
  const _rds=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
  const _rdSl=_rds.map(el=>el.scrollLeft);
  const pick=document.getElementById("rdPick");if(pick)pick.innerHTML=rdPickHTML();
  const board=document.getElementById("rdBoard");if(board)board.innerHTML=rdBoardHTML();
  const mpick=document.getElementById("rdmPick");if(mpick)mpick.innerHTML=rdmPickHTML();
  const mboard=document.getElementById("rdmBoard");if(mboard)mboard.innerHTML=rdBoardHTML();
  const st=rdStateCount();
  const g=document.getElementById("rdGoodN"),w=document.getElementById("rdWeakN");
  if(g)g.textContent=st.good;if(w)w.textContent=st.weak;
  const ps=document.getElementById("rdmPickStat");if(ps)ps.textContent=`响亮${st.good}·偏小${st.weak}`;
  renderTabBadges();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const now=[...document.querySelectorAll('#rdPick .rd-seat-scroll')];
    now.forEach((el,i)=>{if(_rdSl[i]!=null){try{el.scrollLeft=_rdSl[i];}catch(e){}}});
  }));
}
/* 全屏紧凑点选条：全班名单按座位序，每生 👍|名字|👎 三个小按钮，选中变色；节约地方 */
/* 底部姓名等宽网格自适应列数：优先让每行排满、少留空尾，同时保证每格够宽不挤字（3字名不截断）。
   兜底由 CSS 的 auto-fill 负责；隐藏时 clientWidth=0 直接跳过。 */
function rdFitPickCols(){
  const box=document.getElementById("rdmPick");if(!box)return;
  const n=box.children.length;
  if(!n){box.style.gridTemplateColumns="";return;}
  const W=box.clientWidth;if(!W)return;
  const gap=parseFloat(getComputedStyle(box).columnGap)||6;
  const minW=window.innerWidth<=520?74:80;
  const maxCols=Math.max(1,Math.floor((W+gap)/(minW+gap)));
  let best=Math.min(maxCols,n),bestScore=1e9;
  for(let c=Math.min(maxCols,n);c>=Math.max(1,maxCols-4);c--){
    const rows=Math.ceil(n/c),empty=(c-(n%c))%c,score=rows*1000+empty;
    if(score<bestScore){bestScore=score;best=c;}
  }
  box.style.gridTemplateColumns="repeat("+best+",minmax(0,1fr))";
}
let RD_FIT_RAF=null;
if(typeof window!=="undefined")window.addEventListener("resize",()=>{try{const m=document.getElementById("rdMask");if(m&&m.classList.contains("show")&&!RD_FIT_RAF){RD_FIT_RAF=requestAnimationFrame(()=>{RD_FIT_RAF=null;rdFitPickCols();});}}catch(e){}});
function rdmPickHTML(){
  const names=hwSortNames(roster());
  const st=rdStateCount();
  const chip=(n)=>{
    const s=rdStateOf(n);
    return `<span class="rdm-chip ${s}" data-n="${n}"><span class="c-b up" onclick="rdMark('${n}','good')" title="响亮+2">👍</span><span class="c-nm">${n}</span><span class="c-b dn" onclick="rdMark('${n}','weak')" title="偏小−2">👎</span></span>`;
  };
  return names.map(chip).join("");
}
/* 座位点选区：照搬座位表 3-3-3 走道 + 讲台前2人；每格仿作业 👍|名字|👎 三段式，选中整格变色。
   搜索命中高亮、未命中淡化；转出学生本就不在座位表，天然不出现。 */
function rdPickHTML(){
  const st=seatData(), q=RD_SEARCH.trim();
  const cell=(n)=>{
    if(!n||n==="空座")return `<div class="rd-seat empty-s">空座</div>`;
    const state=rdStateOf(n), match=!q||hwNameMatch(n,q);
    const up=`<span class="rd-mini up" onclick="rdMark('${n}','good')" title="读书声音响亮·表扬+2">👍</span>`;
    const dn=`<span class="rd-mini dn" onclick="rdMark('${n}','weak')" title="读书声音偏小·提醒−2">👎</span>`;
    return `<div class="rd-seat ${state}" data-n="${n}" style="${match?'':'opacity:.28'}"><span class="rd-nm">${n}</span><span class="rd-btns">${up}${dn}</span></div>`;
  };
  const rowBlock=(r)=>{
    const cells=r.slice(1).map((n,i)=>`<div style="${i===3||i===6?'border-left:3px solid #334155;padding-left:2px':''}">${cell(n)}</div>`);
    return `<div class="rd-rowlab">${r[0]}</div>`+cells.join("");
  };
  const podium=`<div class="rd-rowlab" style="background:transparent;border:none"></div>${cell(st.front[0])}<div class="rd-podium">讲 台</div>${cell(st.front[1])}`;
  let h=`<div class="rd-seat-scroll"><div class="rd-seat-grid">`;
  (st.rows||[]).forEach(r=>{h+=rowBlock(r);});
  h+=podium+`</div></div>`;
  if(q){const hit=roster().filter(n=>hwNameMatch(n,q)).length;h+=`<div class="hw-search-hint">搜索「${q}」命中 ${hit} 人（座位表淡化为未命中）</div>`;}
  return h;
}
/* 上墙展示板：左右两栏，直接写名字（不加评价词），新点的排前；点击名字可撤下。常驻页面顶部即投屏画面。 */
function rdBoardHTML(){
  const day=rdDay();
  const cell=(a,k)=>`<span class="rd-name" onclick="rdMark('${a.n}','${k}')" title="点击撤下">${a.n}</span>`;
  const good=day.good.slice().reverse().map(a=>cell(a,'good')).join("")||`<span style="font-size:15px;opacity:.55;font-weight:700">（暂无）</span>`;
  const weak=day.weak.slice().reverse().map(a=>cell(a,'weak')).join("")||`<span style="font-size:15px;opacity:.55;font-weight:700">（暂无）</span>`;
  return `<div class="rd-board">
    <div class="rd-col good"><h4>🌟 读书声响亮 <span style="margin-left:auto;font-size:.72em">${day.good.length}人</span></h4><div class="rd-names">${good}</div></div>
    <div class="rd-col weak"><h4>📢 读书声音偏小 <span style="margin-left:auto;font-size:.72em">${day.weak.length}人</span></h4><div class="rd-names">${weak}</div></div>
  </div>`;
}
/* 搜索只切座位格淡化与提示条，不重建点选区（保住横向 scrollLeft、不打断中文组词）、不写回同值输入框（防光标跳末尾） */
function rdOnSearch(v){
  RD_SEARCH=v;
  const q=RD_SEARCH.trim(),p=document.getElementById("rdPick");
  if(p){
    p.querySelectorAll(".rd-seat[data-n]").forEach(el=>{el.style.opacity=(!q||hwNameMatch(el.dataset.n,q))?'':'0.28';});
    let hint=p.querySelector(".hw-search-hint");
    if(q){
      const txt=`搜索「${q}」命中 ${roster().filter(n=>hwNameMatch(n,q)).length} 人（座位表淡化为未命中）`;
      if(hint)hint.textContent=txt;else{hint=document.createElement("div");hint.className="hw-search-hint";hint.textContent=txt;p.appendChild(hint);}
    }else if(hint)hint.remove();
  }
  const s=document.getElementById("rdSearch");
  if(s&&s.value!==v)s.value=v;
}
function rdSetDate(v){if(!v)return;RD_CLEAR_UNDO=null;rdUndoHide();RD_DATE=v;RD_DATE_PINNED=true;refresh();RD_syncBadge();}
/* 跨天自愈：一体机晚上不关、次日早读直接点，RD_DATE 会停在昨天。每分钟检查一次：
   若浏览器日期从加载日跨到新一天，且用户没手动 pin 过日期、当前仍停在旧日，则自动切到今天。 */
function rdCheckDay(){
  const t=todayStr();
  if(t===RD_TODAY)return false;
  const oldDay=RD_TODAY; RD_TODAY=t;
  if(RD_DATE_PINNED||RD_DATE!==oldDay)return false;   /* 用户手动选过、或当前已不在旧日 → 不打扰 */
  RD_DATE=t;
  if(CUR==="rd")refresh();
  RD_syncBadge();
  return true;
}

/* 顶栏日期改为早读倒计时：按作息 TT_TIMES 早读 06:40~07:50（早1开始→早2结束）。
   早读前=距早读开始，早读中=距下课（剩≤60秒标红），结束后=早读已结束；只改 #rdmDate 文本不重建页面 */
let RD_CD_T=null;
function rdCDText(now){
  const d=now||new Date();
  const sec=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
  const s=TT_TIMES["早1"][0]*60,e=TT_TIMES["早2"][1]*60;
  const p2=v=>String(v).padStart(2,"0");
  const fmt=x=>{const h=Math.floor(x/3600),m=Math.floor(x%3600/60),ss=x%60;return (h?p2(h)+":":"")+p2(m)+":"+p2(ss);};
  if(sec<s)return{t:"距早读 "+fmt(s-sec),cls:"pre"};
  if(sec<e)return{t:"距下课 "+fmt(e-sec),cls:(e-sec)<=60?"urgent":""};
  return{t:"早读已结束",cls:"done"};
}
function rdCountdown(){
  const d=document.getElementById("rdmDate");if(!d)return;
  const o=rdCDText();if(d.textContent!==o.t)d.textContent=o.t;
  d.className=o.cls;
  const p2=v=>String(v).padStart(2,"0");
  d.title=`早读课 ${p2(TT_TIMES["早1"][0])}:00–${p2(TT_TIMES["早2"][1])}:00`;
}
function rdCDStart(){rdCountdown();if(RD_CD_T)clearInterval(RD_CD_T);RD_CD_T=setInterval(()=>{if(!document.hidden)rdCountdown();},500);}
function rdCDStop(){if(RD_CD_T){clearInterval(RD_CD_T);RD_CD_T=null;}}
/* 全屏投屏：打开即铺满展板+控制按钮+紧凑点选；切页/ESC 自动关。 */
function rdFullOpen(){
  const m=document.getElementById("rdMask");if(!m)return;
  rdFillMask();m.classList.add("show");
  rdFitPickCols();   /* 显示后才有宽度：按实际宽度把底部姓名排成等宽满行网格，不出滚动条 */
  rdCDStart();       /* 顶栏倒计时每秒刷新（只改文字） */
  RD_mqttConnect();  /* 进全屏确保通道已连；retain 会把大屏最新名单推来，不用本机覆盖 */
  RD_syncBadge();
}
function rdFullClose(){const m=document.getElementById("rdMask");if(m)m.classList.remove("show");rdCDStop();}
function rdFillMask(){
  rdCountdown();
  const b=document.getElementById("rdmBoard");if(b)b.innerHTML=rdBoardHTML();
  const p=document.getElementById("rdmPick");if(p)p.innerHTML=rdmPickHTML();
  rdFitPickCols();
  const st=rdStateCount(),ps=document.getElementById("rdmPickStat");if(ps)ps.textContent=`响亮${st.good}·偏小${st.weak}`;
  RD_syncBadge();
}
/* 清空撤销：误点确认后 10 秒内可一键恢复本日名单与对应积分，并同步大屏/手机。
   名单恢复用新的 Lamport 时间戳重发（> 清空 clr），因此远端合并不会把恢复记录当旧记录作废。 */
let RD_CLEAR_UNDO=null,RD_UNDO_T=null;
function rdUndoHide(){
  if(RD_UNDO_T){clearTimeout(RD_UNDO_T);RD_UNDO_T=null;}
  ["rdUndoSlot","rdmUndoSlot"].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML="";});
}
function rdUndoShow(){
  const bar=`<div class="rd-undo-bar">🧹 已清空本日早读 <button onclick="rdUndoClear()">↩ 撤销</button></div>`;
  ["rdUndoSlot","rdmUndoSlot"].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=bar;});
  if(RD_UNDO_T)clearTimeout(RD_UNDO_T);
  RD_UNDO_T=setTimeout(()=>{RD_CLEAR_UNDO=null;rdUndoHide();},10000);
}
function rdUndoClear(){
  const u=RD_CLEAR_UNDO;
  if(!u||u.date!==RD_DATE){RD_CLEAR_UNDO=null;rdUndoHide();return;}
  const tick=RD_clkTick(),restored={good:[],weak:[],gone:{},clr:u.clr};
  u.day.good.forEach((x,i)=>restored.good.push({n:x.n,t:tick+i+1}));
  u.day.weak.forEach((x,i)=>restored.weak.push({n:x.n,t:tick+i+1}));
  const all=LS("g16_read",{});all[RD_DATE]=restored;LSset("g16_read",all);
  /* 积分：先撤掉刚才登记的删除墓碑，再把快照流水并回（按 id 去重） */
  const ids={};u.pt.forEach(e=>ids[e.id]=1);
  LSset("g16_pt_dels",PT_dels().filter(id=>!ids[id]));
  const cur=LS("g16_pt",[]),have={};cur.forEach(e=>have[e.id]=1);
  LSset("g16_pt",cur.concat(u.pt.filter(e=>!have[e.id])));
  RD_CLEAR_UNDO=null;rdUndoHide();rdRepaint();
  RD_publish();PT_publish();RD_syncBadge();
}
function rdClear(){
  const day=rdDay(),n=day.good.length+day.weak.length;
  if(!n){cfmAsk({title:'暂无记录',msg:`${RD_DATE} 还没有早读记录，无需清空。`,icon:'ℹ️',ok:'知道了',blue:true},null);return;}
  cfmAsk({title:'清空本日早读',msg:`将撤下 ${RD_DATE} 全部 ${n} 人的表扬/提醒，对应积分一并撤销。10 秒内可撤销，此操作会同步到大屏。`,icon:'🧹',ok:'确认清空'},()=>{
    const all=LS("g16_read",{});
    const pre="rd:"+RD_DATE+":";
    const isRd=e=>e&&typeof e.hwId==="string"&&e.hwId.indexOf(pre)===0;   /* 类型守卫：脏数据 hwId 非字符串不致崩溃 */
    const ptSnap=LS("g16_pt",[]).filter(isRd);
    RD_CLEAR_UNDO={date:RD_DATE,day:JSON.parse(JSON.stringify(day)),pt:ptSnap,clr:0};
    const clr=RD_clkTick();
    RD_CLEAR_UNDO.clr=clr;
    all[RD_DATE]={good:[],weak:[],gone:{},clr};   /* 留 clr 时间戳：比它旧的对端记录合并后也作废，不会被旧 retain 复活 */
    LSset("g16_read",all);
    ptSnap.forEach(e=>PT_markDel(e.id));
    LSset("g16_pt",LS("g16_pt",[]).filter(e=>!isRd(e)));
    rdRepaint();rdUndoShow();
    if(!RD_publish()) RD_syncBadge("本机已清空·连上自动同步");   /* 未连接也排队(RD_pubOnReady)，CONNACK 到达自动补发 */
  });
}
function vReading(){
  const st=rdStateCount();
  /* 展示板置顶＝投屏画面；点座位格 👍/👎 即上墙；手机与大屏走同一口令实时同步 */
  let h=`<div class="card"><h3>🖥 上墙展示板 <span id="rdSyncBadge" class="rd-sync-badge">📴 未连接·仅本机</span></h3>
    <div id="rdBoard">${rdBoardHTML()}</div>
    <div class="rd-stats"><span style="background:#e8f5e9;color:#2e7d32;border:1.5px solid #a5d6a7">🌟 响亮 <b id="rdGoodN">${st.good}</b> 人</span><span style="background:#fff3e0;color:#e65100;border:1.5px solid #ffcc80">📢 偏小 <b id="rdWeakN">${st.weak}</b> 人</span></div>
    <div id="rdUndoSlot"></div>
    <div class="toolbar rd-actions" style="margin-top:10px">
      <button class="bigbtn" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:800;flex:1;min-width:140px" onclick="rdFullOpen()">🖥 全屏展示（投屏）</button>
      <button class="bigbtn" style="background:#fff;color:var(--c1);border-color:var(--c1);flex:0;min-width:104px" onclick="rdSyncNow()">🔄 立即同步</button>
      <button class="bigbtn rd-clear-btn" onclick="rdClear()">🧹 清空本日</button>
    </div>
    <div class="note" style="display:block;margin-top:8px">📱 手机与大屏<b>无需任何设置，打开本页面即自动同步</b>：手机点学生、大屏展板秒更新，大屏全屏里也能点（两端需联网，同一个班）。点下方座位格 👍/👎 上墙，再点同一按钮撤下、点另一按钮改判。</div>
  </div>`;
  h+=`<div class="card"><h3>👆 点座位上墙</h3>
    <div class="toolbar">
      <input class="sel" id="rdDate" type="date" value="${RD_DATE}" onchange="rdSetDate(this.value)" style="max-width:150px">
      <input id="rdSearch" class="sel" type="search" placeholder="🔍 搜姓名/拼音/首字母，如 ybr" value="${RD_SEARCH.replace(/"/g,'&quot;')}" style="flex:1;min-width:150px" oninput="rdOnSearch(this.value)">
    </div>
    <div class="note" style="display:block;margin-top:8px">座位表布局（左中右三组、走道、讲台前2人）。每格 <b>👍</b>＝读书声响亮、表扬 <b>+2</b>；<b>👎</b>＝声音偏小、提醒 <b>−2</b>，自动计入班级积分。搜索让未命中座位淡化。</div>
    <div id="rdPick">${rdPickHTML()}</div>
  </div>`;
  h+=`<div class="card" id="rdStat">${rdStatHTML()}</div>`;
  return h;
}
/* 早读周/月统计：直接汇总本机 g16_read 最近 90 天记录，不动同步协议。
   「连续偏小预警」按最近连续 ≥3 个有记录早读日均被提醒统计（周末无记录不打断）。 */
let RD_STAT_RANGE='week';
function rdStatDays(range){
  const t=todayStr(),d=new Date(),fmt=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
  let start;
  if(range==='month')start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;
  else if(range==='30')start=fmt(new Date(d.getTime()-29*86400000));
  else start=fmt(new Date(d.getTime()-((d.getDay()+6)%7)*86400000));
  return {start,end:t};
}
function rdStatData(range){
  const {start,end}=rdStatDays(range),all=LS("g16_read",{});
  const days=[],good={},weak={},streak={};
  Object.keys(all).filter(k=>k>=start&&k<=end).sort().forEach(k=>{
    const day=all[k]||{},g=(day.good||[]).map(x=>x&&x.n).filter(Boolean),w=(day.weak||[]).map(x=>x&&x.n).filter(Boolean);
    if(!g.length&&!w.length)return;
    days.push({date:k,g:g.length,w:w.length});
    g.forEach(n=>{good[n]=(good[n]||0)+1;});
    w.forEach(n=>{weak[n]=(weak[n]||0)+1;});
    const ws=new Set(w);
    Object.keys(streak).forEach(n=>{if(!ws.has(n))streak[n]=0;});
    w.forEach(n=>{streak[n]=(streak[n]||0)+1;});
    g.forEach(n=>{streak[n]=0;});
  });
  const rank=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh'));
  return {start,end,days,goodRank:rank(good),weakRank:rank(weak),
    alert:Object.entries(streak).filter(([n,c])=>c>=3).sort((a,b)=>b[1]-a[1]),
    totalGood:days.reduce((s,x)=>s+x.g,0),totalWeak:days.reduce((s,x)=>s+x.w,0)};
}
function rdStatHTML(){
  const r=RD_STAT_RANGE,S=rdStatData(r);
  const seg=[['week','本周'],['month','本月'],['30','近30天']].map(([k,l])=>`<button class="${r===k?'on':''}" onclick="rdStatSet('${k}')">${l}</button>`).join('');
  const max=Math.max(1,...S.days.map(d=>Math.max(d.g,d.w)));
  const bars=S.days.map(d=>`<div class="rd-stat-day" title="${d.date}：响亮 ${d.g} 人 · 偏小 ${d.w} 人"><div class="rd-stat-bars"><div class="rd-stat-b g" style="height:${Math.round(d.g/max*72)}px"></div><div class="rd-stat-b w" style="height:${Math.round(d.w/max*72)}px"></div></div><div class="rd-stat-dt">${d.date.slice(5).replace('-','/')}</div></div>`).join('');
  const chips=(arr,cls,lim)=>arr.slice(0,lim).map(([n,c])=>`<span class="rd-stat-chip ${cls}" onclick="jumpStu('${esc(n)}')" title="点开一生一档">${esc(n)} <b>${c}</b></span>`).join('')||'<span style="font-size:12px;color:var(--mut)">暂无</span>';
  return `<h3>📈 早读周/月统计 <span style="font-size:12px;color:var(--mut);font-weight:600">${S.start} ~ ${S.end}</span></h3>
    <div class="rd-stat-seg">${seg}</div>
    <div class="rd-stat-kpis"><span>有记录 ${S.days.length} 天</span><span>🌟 响亮累计 ${S.totalGood} 人次</span><span>📢 偏小累计 ${S.totalWeak} 人次</span></div>
    ${bars?`<div class="rd-stat-trend">${bars}</div>`:'<div class="empty" style="padding:14px">该范围暂无早读记录</div>'}
    <div class="rd-stat-cols">
      <div class="rd-stat-box"><h4>🌟 响亮榜（次数）</h4><div class="rd-stat-chips">${chips(S.goodRank,'g',10)}</div></div>
      <div class="rd-stat-box"><h4>📢 偏小提醒榜（次数）</h4><div class="rd-stat-chips">${chips(S.weakRank,'w',10)}</div></div>
      <div class="rd-stat-box"><h4>⚠ 连续偏小预警（≥3 个有记录日）</h4><div class="rd-stat-chips">${chips(S.alert,'r',10)}</div></div>
    </div>`;
}
function rdStatSet(r){RD_STAT_RANGE=r;const el=document.getElementById('rdStat');if(el)el.innerHTML=rdStatHTML();}
/* 手动立即同步：确保通道已连 + 推全量名单（本机为准， push 到所有端） */
function rdSyncNow(){
  if(!RD_anyReady()){
    RD_mqttConnect();
    pubToast("正在连接同步通道…");
    setTimeout(()=>{const ok=RD_publish();pubToast(ok?"✅ 已同步到大屏/手机":"⚠ 同步失败，检查网络",ok);RD_syncBadge();},500);
  }else{
    const ok=RD_publish();pubToast(ok?"✅ 已同步到大屏/手机":"⚠ 同步失败，检查网络",ok);
  }
}

/* ---------- 学生积分云端同步（早读/作业/手动加减分全流水多端同步） ----------
   复用早读的 MQTT 双线路连接与 PT_MQTT_TOPIC；全量流水 + 删除墓碑按 id 合并，rev 取最大，
   sender 防回环、PT_APPLYING 抑制 LSset 拦截。家长版不连（见 boot 的 PARENT 守卫）。 */
let PT_APPLYING=false;                       /* 接收远端时抑制 LSset→PT_publish 回环 */
let PT_REV=0;                                /* 本端最新积分版本号(单调，兼容旧端 rev 比较) */
let PT_pubOnReady=false;                     /* 离线时待发标记：连上后自动补发，不丢离线操作 */
function PT_dels(){return LS("g16_pt_dels",[]);}
function PT_markDel(id){const d=PT_dels();if(d.indexOf(id)<0)d.push(id);LSset("g16_pt_dels",d.slice(-300));}
function PT_fullRev(){const PT=LS("g16_pt",[]);let r=PT_REV;PT.forEach(e=>{if(e.t&&e.t>r)r=e.t;});return r;}
/* 发布全量流水：items=当前流水(每条含 t 时间戳)，dels=删除墓碑，rev=单调版本。LSset 拦截触发，节流合并。 */
let PT_pubTimer=null;
function PT_publishNow(){
  if(!RD_anyReady()){PT_pubOnReady=true;RD_mqttConnect();return false;}
  const PT=LS("g16_pt",[]);
  const rev=Math.max(Date.now(),PT_REV+1);PT_REV=rev;
  const payload={app:"pt",v:1,sender:RD_SENDER,rev:rev,items:PT,dels:PT_dels()};
  const pkt=SYNC_P(payload,true,PT_MQTT_TOPIC);
  RD_conns.forEach(cn=>{if(cn.ready&&cn.ws&&cn.ws.readyState===1){try{cn.ws.send(pkt);}catch(e){}}});
  PT_pubOnReady=false;
  return true;
}
function PT_publish(){
  if(PT_APPLYING)return false;
  clearTimeout(PT_pubTimer);
  PT_pubTimer=setTimeout(()=>{PT_pubTimer=null;PT_publishNow();},120);   /* 120ms 节流：一次操作内的多次写入合并成一条 */
  return true;
}
/* 接收积分流水：墓碑并集 + 按 id 幂等合并(本地保留 + 远端新增)。
   不再用 o.rev<=PT_REV 丢弃整条消息：手机/电脑时钟不同步时，慢端流水的 rev 会小于快端 PT_REV，
   按 rev 丢弃会导致慢端加分永远同步不到快端；墓碑并集已能防旧 retain 复活，合并本身幂等。 */
function PT_onSyncMsg(o){
  if(!o||o.app!=="pt"||o.sender===RD_SENDER)return;      /* 忽略自己发的 */
  if(!Array.isArray(o.items))return;
  const remoteDels=Array.isArray(o.dels)?o.dels:[];
  const delSet={},allDels=[];
  PT_dels().concat(remoteDels).forEach(id=>{if(id!=null&&!delSet[id]){delSet[id]=1;allDels.push(id);}});
  const dels=allDels.slice(-300);
  const local=LS("g16_pt",[]);
  const keep=local.filter(e=>!delSet[e.id]);
  const have={};keep.forEach(e=>have[e.id]=1);
  const add=o.items.filter(e=>e&&e.id!=null&&!have[e.id]&&!delSet[e.id]);
  const merged=keep.concat(add);
  PT_APPLYING=true;
  try{LSset("g16_pt",merged);LSset("g16_pt_dels",dels);PT_REV=Math.max(PT_REV,Number(o.rev)||0);}
  finally{PT_APPLYING=false;}
  RD_LAST_SYNC=Date.now();
  /* 刷新积分页/早读徽章（若当前开着）；不重建整页其它部分 */
  if(CUR==="pt")refresh();
  RD_syncBadge("已同步");
}
/* 删除积分流水时登记墓碑：包裹 ptDel / hwDelSit 的删除，供对端同步删除。 */
function PT_del(itemId){
  PT_markDel(itemId);
  LSset("g16_pt",LS("g16_pt",[]).filter(e=>e.id!==itemId));
}

/* ---------- 课程表（单元格可编辑 + 学科聚焦高亮，本地保存） ---------- */
const TT_EXTRA=["自习","空","班会","活动","考试"];
const TT_DAYS=["周一","周二","周三","周四","周五","周六","周日"];
const TT_PERIODS=["早1","早2","第1节","第2节","第3节","第4节","午练","第5节","第6节","第7节","第8节","晚1","晚2","晚3","晚4","晚5"];
/* 每节课起止时间（分钟，6:30=390），用于红色时间线定位。老师可按本校作息改这里 */
/* 每节课起止时间（分钟，6:30=390），用于红色时间线定位。与《2026~2027学年高三秋季作息时间表（11月起执行）》一致：
   早读 7∶20~7∶50（拆为早1/早2两格各15分钟），第一节 8∶00 起。 */
const TT_TIMES={
  "早1":[6*60+40,7*60+20],"早2":[7*60+20,7*60+50],"第1节":[8*60,8*60+40],"第2节":[9*60,9*60+40],
  "第3节":[9*60+50,10*60+40],"第4节":[10*60+50,11*60+35],"午练":[12*60+5,12*60+45],"第5节":[13*60+45,14*60+30],
  "第6节":[14*60+40,15*60+25],"第7节":[16*60+5,16*60+50],"第8节":[17*60,17*60+45],"晚1":[18*60+10,18*60+55],
  "晚2":[18*60+55,19*60+45],"晚3":[19*60+55,20*60+40],"晚4":[20*60+40,21*60+30],"晚5":[21*60+40,22*60+20]
};
/* 兜底课表（正常构建由 meta.tt 注入的年级总课表覆盖）：高三16班 11.21改版年级总课表，含任课教师。
   周六周日按高三自主学习填“自习”，老师可按实际手改。 */
const TT_DEF={
"周一":{"早1":{subj:"语文",teacher:"陆蕊"},"早2":{subj:"英语",teacher:"钟新"},"第1节":{subj:"英语",teacher:"钟新"},"第2节":{subj:"语文",teacher:"陆蕊"},"第3节":{subj:"地理",teacher:"王馨珧"},"第4节":{subj:"物理",teacher:"孙威"},"午练":{subj:"物理",teacher:"孙威"},"第5节":{subj:"数学",teacher:"王子艳"},"第6节":{subj:"数学",teacher:"王子艳"},"第7节":{subj:"英语",teacher:"钟新"},"第8节":{subj:"化学",teacher:"蔡子恒"},"晚1":{subj:"英语",teacher:"钟新"},"晚2":{subj:"数学",teacher:"王子艳"},"晚3":{subj:"数学",teacher:"王子艳"},"晚4":{subj:"化学",teacher:"蔡子恒"},"晚5":{subj:"物理",teacher:"孙威"}},
"周二":{"早1":{subj:"英语",teacher:"钟新"},"早2":{subj:"语文",teacher:"陆蕊"},"第1节":{subj:"语文",teacher:"陆蕊"},"第2节":{subj:"物理",teacher:"孙威"},"第3节":{subj:"化学",teacher:"蔡子恒"},"第4节":{subj:"数学",teacher:"王子艳"},"午练":{subj:"化学",teacher:"蔡子恒"},"第5节":{subj:"体育",teacher:"许一凡"},"第6节":{subj:"地理",teacher:"王馨珧"},"第7节":{subj:"数学",teacher:"王子艳"},"第8节":{subj:"英语",teacher:"钟新"},"晚1":{subj:"地理",teacher:"王馨珧"},"晚2":{subj:"物理",teacher:"孙威"},"晚3":{subj:"化学",teacher:"蔡子恒"},"晚4":{subj:"数学",teacher:"王子艳"},"晚5":{subj:"语文",teacher:"陆蕊"}},
"周三":{"早1":{subj:"地理",teacher:"王馨珧"},"早2":{subj:"化学",teacher:"蔡子恒"},"第1节":{subj:"化学",teacher:"蔡子恒"},"第2节":{subj:"数学",teacher:"王子艳"},"第3节":{subj:"数学",teacher:"王子艳"},"第4节":{subj:"地理",teacher:"王馨珧"},"午练":{subj:"数学",teacher:"王子艳"},"第5节":{subj:"语文",teacher:"陆蕊"},"第6节":{subj:"语文",teacher:"陆蕊"},"第7节":{subj:"英语",teacher:"钟新"},"第8节":{subj:"物理",teacher:"孙威"},"晚1":{subj:"语文",teacher:"陆蕊"},"晚2":{subj:"数学",teacher:"王子艳"},"晚3":{subj:"物理",teacher:"孙威"},"晚4":{subj:"地理",teacher:"王馨珧"},"晚5":{subj:"英语",teacher:"钟新"}},
"周四":{"早1":{subj:"语文",teacher:"陆蕊"},"早2":{subj:"英语",teacher:"钟新"},"第1节":{subj:"英语",teacher:"钟新"},"第2节":{subj:"英语",teacher:"钟新"},"第3节":{subj:"物理",teacher:"孙威"},"第4节":{subj:"化学",teacher:"蔡子恒"},"午练":{subj:"地理",teacher:"王馨珧"},"第5节":{subj:"数学",teacher:"王子艳"},"第6节":{subj:"语文",teacher:"陆蕊"},"第7节":{subj:"地理",teacher:"王馨珧"},"第8节":{subj:"英语",teacher:"钟新"},"晚1":{subj:"数学",teacher:"王子艳"},"晚2":{subj:"数学",teacher:"王子艳"},"晚3":{subj:"英语",teacher:"钟新"},"晚4":{subj:"地理",teacher:"王馨珧"},"晚5":{subj:"化学",teacher:"蔡子恒"}},
"周五":{"早1":{subj:"英语",teacher:"钟新"},"早2":{subj:"语文",teacher:"陆蕊"},"第1节":{subj:"英语",teacher:"钟新"},"第2节":{subj:"语文",teacher:"陆蕊"},"第3节":{subj:"数学",teacher:"王子艳"},"第4节":{subj:"地理",teacher:"王馨珧"},"午练":{subj:"数学",teacher:"王子艳"},"第5节":{subj:"体育",teacher:"许一凡"},"第6节":{subj:"化学",teacher:"蔡子恒"},"第7节":{subj:"物理",teacher:"孙威"},"第8节":{subj:"语文",teacher:"陆蕊"},"晚1":{subj:"语文",teacher:"陆蕊"},"晚2":{subj:"物理",teacher:"孙威"},"晚3":{subj:"化学",teacher:"蔡子恒"},"晚4":{subj:"物理",teacher:"孙威"},"晚5":{subj:"地理",teacher:"王馨珧"}}
};
(function(){const z={};TT_PERIODS.forEach(p=>z[p]={subj:"自习",teacher:""});["周六","周日"].forEach(d=>TT_DEF[d]=JSON.parse(JSON.stringify(z)));})();
function ttDefault(){const grid={};
  TT_DAYS.forEach(d=>{grid[d]={};TT_PERIODS.forEach(p=>grid[d][p]=null);});
  Object.entries(TT_DEF).forEach(([d,ps])=>Object.entries(ps).forEach(([p,c])=>{grid[d][p]={subj:c.subj,teacher:c.teacher||""};}));
  return {days:TT_DAYS.slice(0),periods:TT_PERIODS,grid};}
function getTT(){let t=LS("g16_tt",null);
  /* 发布到云端后云端即最新权威：本地已有完整课表时不再因发版(BUILD变化)用内置注入值覆盖，避免已发布/已改课表被打回内置初始。
     仅在【本地无课表】或【课表节次结构落后于新版】时才用注入课表刷新（保留旧缓存缺晚自习的升级兜底）。 */
  if(!t){const d=DATA.meta.tt||ttDefault();LSset("g16_tt",d);LSset("g16_tt_b",BUILD);return d;} /* 首次/默认课表优先用注入的 meta.tt，缺省回退写死的16班课表 */
  LSset("g16_tt_b",BUILD);   /* 仅登记已同步到本 BUILD，供其它逻辑读取；不再触发覆盖 */
  if(t&&t.grid&&t.periods&&t.days&&t.days.length){
    if(t.periods.length!==TT_PERIODS.length){const d=ttDefault();LSset("g16_tt",d);return d;} /* 节次结构升级，自动刷新为最新课表 */
    let ch=false; /* 迁移：补齐缺失天（如周六周日）与缺失节次 */
    TT_DAYS.forEach(d=>{if(!t.days.includes(d)){t.days.push(d);t.grid[d]={};TT_PERIODS.forEach(p=>{if(!t.grid[d][p])t.grid[d][p]=null;});ch=true;}});
    TT_PERIODS.forEach(p=>{if(!t.periods.includes(p)){t.periods.push(p);ch=true;}});
    if(ch)LSset("g16_tt",t);
    return t;
  }
  const d=ttDefault();LSset("g16_tt",d);return d;}
/* 计算当前时间所在：今天星期、当前节次、状态（in/between/before/after） */
function ttNowInfo(){const now=new Date(),nowMin=now.getHours()*60+now.getMinutes();
  const DOW=["周日","周一","周二","周三","周四","周五","周六"];const today=DOW[now.getDay()];
  let cur=-1,status="rest";
  for(let i=0;i<TT_PERIODS.length;i++){const[s,e]=TT_TIMES[TT_PERIODS[i]];if(nowMin>=s&&nowMin<=e){cur=i;status="in";break;}}
  if(cur<0){const f=TT_TIMES[TT_PERIODS[0]][0],l=TT_TIMES[TT_PERIODS[TT_PERIODS.length-1]][1];
    status=nowMin<f?"before":nowMin>l?"after":"between";}
  return {nowMin,today,cur,status};}
let TT_FOCUS=null;
let TT_MODE="view";   /* view=浏览编辑；swap=对调两节；tl=临时调课箭头 */
let TT_SEL=null;      /* {d,p} 第一选中格 */
/* 工具栏线性图标 */
const TT_IC={
  swap:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>`,
  tl:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l4 4-4 4M4 7h16M8 21l-4-4 4-4M20 17H4"/></svg>`,
  copy:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>`,
  reset:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`,
  exp:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 11l4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
  cloud:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a4 4 0 0 0 .6-7.96A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 6.5 18"/><path d="M12 12v6M9.5 14.5L12 12l2.5 2.5"/></svg>`
};
/* 周末临时课表：周六/周日两列，按周末课表的真实节次时间合并成一张表（时间轴与工作日分开，不再错用工作日时间）。
   数据源 weData()=DATA.meta.weekendTt（构建期注入，只读）；时间与课程一一对应，空时段留空。 */
function ttWeekendTable(){
  const w=weData();
  if(!w||!w.days||!w.days.length)return '';
  const es=s=>String(s==null?"":s).replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const fmt=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  /* 周六/周日各自独立成表：两天同名节次时间不同，不能合并到一条时间轴（否则第6/7/8节重复）。
     每张表按本天真实节次时间纵排，桌面并排、手机堆叠，铺满宽度。无空格子，自然无灰圆。 */
  let h=`<div class="card we-tt-card"><h3>🗓 ${es(w.title||"周末临时课表")} <span class="we-range">${es(w.days[0].short)} – ${es(w.days[w.days.length-1].short)}</span></h3>`;
  h+=`<div class="note" style="margin-bottom:10px">${es(w.days.map(d=>d.label).join("/"))}按各自<b>真实节次时间</b>排列（与工作日时间轴分开）。数据来自 ${es(w.source)}，按本班列提取。</div>`;
  h+=`<div class="we-days">`;
  const todayLabel=ttNowInfo().today;  /* 今天星期几，用于高亮+定位时间线 */
  w.days.forEach((day,di)=>{
    const isToday=day.label===todayLabel;
    h+=`<div class="we-day-col" data-label="${es(day.label)}"><div class="we-day-hd${isToday?" today":""}">${es(day.label)}<small>${es(day.short)}${isToday?" · 今天":""}</small></div>`;
    h+=`<table class="we-day-grid"><tbody>`;
    (day.rows||[]).forEach(r=>{
      /* 起止时间全显示：优先用源表 time 字段，兜底按 s/e 计算 */
      const tm=r.time?String(r.time).replace(/：/g,":"):(r.e!=null?fmt(r.s)+"-"+fmt(r.e):fmt(r.s));
      const se=(r.s!=null&&r.e!=null)?` data-s="${r.s}" data-e="${r.e}" data-kind="${es(r.kind||"")}"`:"";
      if(r.kind==="rest"||!r.subj){h+=`<tr class="we-rest"${se}><td class="p">${es(r.p)}</td><td class="tm">${es(tm)}</td><td class="ct">午休</td></tr>`;return;}
      const col=SCOL[r.subj]||"#94a3b8";
      const note=r.tag?`<span class="swap-note">${es(r.tag)}</span>`:"";
      h+=`<tr${se}><td class="p">${es(r.p)}</td><td class="tm">${es(tm)}</td><td class="ct"><div class="tt-cell we-cell" style="background:${col}">${es(r.subj)}<span class="tch">${es(r.teacher||"")}</span>${note}</div></td></tr>`;
    });
    h+=`</tbody></table><div class="we-nowline"><span></span></div></div>`;
  });
  h+=`</div></div>`;
  return h;
}
function vTimetable(){
  const t=getTT();const ni=ttNowInfo();
  const fmt=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  /* 工作日表只显示周一~周五；周六周日改由周末临时课表区块按真实节次时间呈现（时间轴分开，不再错用工作日时间） */
  const WD=new Set(["周一","周二","周三","周四","周五"]);
  const wd=t.days.filter(d=>WD.has(d));
  const subs=[...SUBS,...TT_EXTRA].filter(s=>s!=="空");
  const arrowsNow=ttArrowsAll().filter(ttArrowActive);
  const mark={};arrowsNow.forEach(a=>{mark[a.a.d+"|"+a.a.p]="tla";mark[a.b.d+"|"+a.b.p]="tlb";});
  /* 对调（永久互换）标记：两节互相配对，格子显示对方位置，一眼看出哪两节对调 */
  const swapsAll=(t.swaps)||[];
  const swMap={};swapsAll.forEach(pr=>{swMap[pr.a.d+"|"+pr.a.p]=pr.b;swMap[pr.b.d+"|"+pr.b.p]=pr.a;});
  let h=`<div class="card"><h3>🗓 课程表</h3>
    <div class="note" style="margin-bottom:8px">点单元格可编辑科目与任课教师；点上方学科标签可<b>高亮聚焦</b>该学科全部课程。红色横线为<b>当前时间定位线</b>。数据自动保存在本设备，<b>老师可直接手改</b>。</div>
    <div class="subj-chips">`;
  subs.forEach(s=>{const col=SCOL[s]||"#94a3b8";const on=TT_FOCUS===s;h+=`<span class="sc ${on?'on':''}" style="${on?`background:${col};border-color:${col}`:''}" onclick="ttFocus('${s}')">${s}</span>`;});
  h+=`<span class="sc" style="${TT_FOCUS?'background:var(--c1);color:#fff;border-color:var(--c1)':''}" onclick="ttFocus(null)">${TT_FOCUS?'✕ 取消聚焦':'全部'}</span></div>`;
  if(TT_MODE==="swap")h+=`<div class="tt-banner swap">🔁 对调模式${TT_SEL?(' · 已选 '+TT_SEL.d+' '+TT_SEL.p):''}<span class="x" onclick="ttMode('swap')">退出 ✕</span></div>`;
  else if(TT_MODE==="tl")h+=`<div class="tt-banner tl">🔀 调课模式${TT_SEL?(' · 已选 '+TT_SEL.d+' '+TT_SEL.p):''}<span onclick="ttClearTl()" style="cursor:pointer;font-weight:600;margin-left:auto">清除箭头</span><span class="x" style="margin-left:8px" onclick="ttMode('tl')">退出 ✕</span></div>`;
  h+=`<div class="tt-wrap tt-main-wrap"><table class="tt-grid narrow tt-main"><tr><th class="pr"></th>${wd.map(d=>`<th class="${d===ni.today?'today':''}">${d}</th>`).join("")}</tr>`;
  t.periods.forEach((p,pi)=>{
    const tp=TT_TIMES[p];
    const tm=tp?fmt(tp[0])+"-"+fmt(tp[1]):"";  /* 起止时间全显示 */
    h+=`<tr><td class="pr">${p}<small>${tm}</small></td>`;
    wd.forEach(d=>{
      const cell=t.grid[d]&&t.grid[d][p];
      const subj=cell?cell.subj:null;
      const dim=TT_FOCUS&&TT_FOCUS!==subj?"dim":"";
      const hot=TT_FOCUS&&TT_FOCUS===subj?"hot":"";
      const now=(d===ni.today&&pi===ni.cur)?"now":"";
      const ct=d===ni.today?"col-today":"";
      const selc=(TT_MODE!=="view"&&TT_SEL&&TT_SEL.d===d&&TT_SEL.p===p)?" sel":"";
      const key=d+"|"+p, arrc=mark[key]?(" "+mark[key]):"";
      const sw=swMap[key];const swc=sw?(" tws"):"";
      const cls=[ct,dim,hot,now,selc,arrc,swc].filter(Boolean).join(" ");
      const atr=`data-d="${d}" data-p="${p}" onclick="ttCellClick('${d}','${p}')"`;
      const swNote=sw?`<span class="swap-note">↔ ${sw.d}${sw.p}</span>`:"";
      if(!subj)h+=`<td class="${ct}"><div class="tt-cell empty ${cls}" ${atr}>—${swNote}</div></td>`;
      else{h+=`<td class="${ct}"><div class="tt-cell ${cls}" style="background:${SCOL[subj]||"#94a3b8"}" ${atr}>${subj}<span class="tch">${cell.teacher||""}</span>${swNote}</div></td>`;}
    });
    h+=`</tr>`;
  });
  h+=`</table><svg id="ttArrows"></svg><div id="ttNowLine" class="tt-nowline"><span></span></div></div></div>`;
  h+=`<div class="tt-toolbar">
    <button class="tt-tbtn tt-editbtn ${TT_MODE==='swap'?'active':''}" onclick="ttMode('swap')">${TT_IC.swap}<span>对调</span></button>
    <button class="tt-tbtn tt-editbtn ${TT_MODE==='tl'?'active':''}" onclick="ttMode('tl')">${TT_IC.tl}<span>调课</span></button>
    <button class="tt-tbtn" onclick="ttCopyDay()">${TT_IC.copy}<span>复制某天</span></button>
    <button class="tt-tbtn" onclick="ttReset()">${TT_IC.reset}<span>清空重排</span></button>
    ${cloudBase()?`<button class="tt-tbtn" onclick="openHistory('tt')">${TT_IC.reset}<span>历史版本</span></button>`:""}
    ${cloudBase()&&localDirty(cloudTtKey())?`<button class="tt-tbtn" onclick="discardLocal('tt')">${TT_IC.reset}<span>撤销调整</span></button>`:""}
    <button class="tt-tbtn" onclick="exportTimetable()">${TT_IC.exp}<span>导出</span></button>
    <button class="tt-tbtn" onclick="ttExportImage()">${TT_IC.exp}<span>导出图片</span></button>
    ${cloudBase()?`<button class="tt-tbtn accent" onclick="publishTt()">${TT_IC.cloud}<span>${localDirty(cloudTtKey())?'发布·待发布':'发布云端'}</span></button>`:""}
  </div>`;
  h+=ttWeekendTable();  /* 周末临时课表：独立时间轴，展示周六/周日真实课程 */
  if(!TT_TIMER){TT_TIMER=setInterval(ttTick,30000);}  /* 进入课表页启动实时定位线（离开即由 go 清理） */
  window.removeEventListener("resize",ttDrawArrows);window.addEventListener("resize",ttDrawArrows);
  setTimeout(()=>{ttTick();ttDrawArrows();},60);
  return h;
}
/* 在课表渲染后，按当前时间画出红色定位线（横贯全表，定位"现在"） */
function ttDrawNow(){
  const wrap=document.querySelector(".tt-wrap");if(!wrap)return;
  const tbl=wrap.querySelector(".tt-grid");if(!tbl)return;
  const rows=[...tbl.querySelectorAll("tr")];if(rows.length<2)return;
  const line=document.getElementById("ttNowLine");if(!line)return;
  /* 周末不画工作日表红线：今天周六/周日时工作日表（周一~周五）不上课，红线横穿会误导；
     周末时段由 weDrawNow 在周末临时课表上单独画。工作日表只在工作日显示当前时刻。 */
  const _dow=ttNowInfo().today;
  if(_dow==="周六"||_dow==="周日"){line.style.display="none";return;}
  const wr=wrap.getBoundingClientRect();
  const top=y=>y.getBoundingClientRect().top-wr.top+wrap.scrollTop;
  /* 行 → 节次映射（按行首文本，防顺序错位） */
  const rowOf={},labels=[];
  rows.forEach(r=>{const td=r.querySelector("td.pr");if(!td)return;
    const lbl=(td.childNodes[0]&&td.childNodes[0].textContent||td.textContent).trim().split("\n")[0].trim();
    rowOf[lbl]=r;labels.push(lbl);});
  const dataRows=rows.filter(r=>r.querySelector("td.pr"));
  if(!dataRows.length)return;
  const first=dataRows[0],last=dataRows[dataRows.length-1];
  const ni=ttNowInfo();
  let y=null,hitLabel=null;
  if(ni.status==="before"){y=top(first);}
  else if(ni.status==="after"){y=top(last)+last.getBoundingClientRect().height;}
  else{
    for(let i=0;i<labels.length;i++){
      const tm=TT_TIMES[labels[i]];if(!tm)continue;
      const[s,e]=tm,r=rowOf[labels[i]];if(!r)continue;
      const rTop=top(r),rH=r.getBoundingClientRect().height;
      if(ni.nowMin<s){y=rTop;break;}                       /* 课间/午休：贴下一节行顶 */
      if(ni.nowMin<=e){y=rTop+Math.max(0,Math.min(1,(ni.nowMin-s)/(e-s)))*(rH-2);hitLabel=labels[i];break;} /* 行内按时间比例 */
    }
    if(y===null)y=top(last)+last.getBoundingClientRect().height;
  }
  line.style.top=y+"px";
  line.style.width=tbl.offsetWidth+"px";
  const hh=String(Math.floor(ni.nowMin/60)).padStart(2,"0"),mm=String(ni.nowMin%60).padStart(2,"0");
  /* 早读/午练时段用语义标签，避免"现在 XX:XX"落在非上课节次上 */
  const special=hitLabel&&(hitLabel.indexOf("早")===0?"早读中":hitLabel==="午练"?"午练中":"");
  const tag=ni.status==="before"?"今日未开始":ni.status==="after"?"今日已结束"
            :ni.status==="between"?`课间 ${hh}:${mm}`
            :(special||`现在 ${hh}:${mm}`);
  line.querySelector("span").textContent=tag;
  line.style.display="block";
}
/* 周末临时课表：只在"今天"对应的那张表画红色定位线（周六/周日各自时间轴，用行 data-s/data-e 分钟值）。
   非周末或今天不在课表两天内 → 不画。每30秒随 ttTick 重画。 */
function weDrawNow(){
  const cols=[...document.querySelectorAll('.we-day-col')];if(!cols.length)return;
  const ni=ttNowInfo(),w=weData();
  /* 假日课表可能含周五/周六/周日等任意天（如元旦1.1-1.3），只要当天在假日表标签内就画红线 */
  if(!w||!w.days.some(d=>d.label===ni.today)){cols.forEach(c=>{const l=c.querySelector('.we-nowline');if(l)l.style.display="none";});return;}
  const now=ni.nowMin;
  const hh=String(Math.floor(now/60)).padStart(2,"0"),mm=String(now%60).padStart(2,"0");
  cols.forEach(col=>{
    const line=col.querySelector('.we-nowline');if(!line)return;
    if(col.getAttribute("data-label")!==ni.today){line.style.display="none";return;}
    const rows=[...col.querySelectorAll('.we-day-grid tbody tr')].filter(r=>r.dataset.s!=null&&r.dataset.e!=null);
    if(!rows.length){line.style.display="none";return;}
    const cr=col.getBoundingClientRect();
    const top=y=>y.getBoundingClientRect().top-cr.top;
    const first=rows[0],last=rows[rows.length-1];
    const s0=+first.dataset.s,eN=+last.dataset.e;
    let y=null,tag="";
    if(now<s0){y=top(first);tag="今日未开始";}
    else if(now>eN){y=top(last)+last.getBoundingClientRect().height;tag="今日已结束";}
    else{
      for(const r of rows){
        const s=+r.dataset.s,e=+r.dataset.e,rTop=top(r),rH=r.getBoundingClientRect().height;
        if(now<s){y=rTop;tag=`课间 ${hh}:${mm}`;break;}
        if(now<=e){
          y=rTop+Math.max(0,Math.min(1,(now-s)/(e-s)))*(rH-2);
          /* 午休/早读/班会等非上课节次用语义标签，避免"现在 XX:XX"像在上课 */
          const k=r.dataset.kind||"";
          tag=k==="rest"?"午休中":k==="early"?"早读中":k==="meeting"?"班会中":`现在 ${hh}:${mm}`;
          break;
        }
      }
      if(y===null){y=top(last)+last.getBoundingClientRect().height;tag="今日已结束";}
    }
    line.style.top=y+"px";
    line.style.width=col.querySelector('.we-day-grid').offsetWidth+"px";
    line.querySelector("span").textContent=tag;
    line.style.display="block";
  });
}
let TT_TIMER=null;
/* 平时课表：每30秒按当前时间重画红色定位线，停留跨节次后红线自动跟随；周末表同步 */
function ttTick(){if(CUR==="tt"){ttDrawNow();weDrawNow();}}
function ttFocus(sub){TT_FOCUS=(TT_FOCUS===sub)?null:sub;refresh();}
/* ============ 课表「对调 / 调课」交互（与座位表对调同款体验） ============ */
/* 当周周一日期字符串：调课箭头按周存储，跨周自动失效 */
function ttWeekStart(){const n=new Date();const day=(n.getDay()+6)%7;n.setHours(0,0,0,0);n.setDate(n.getDate()-day);const p=x=>String(x).padStart(2,"0");return n.getFullYear()+"-"+p(n.getMonth()+1)+"-"+p(n.getDate());}
function ttArrowsAll(){const t=getTT();if(!t.tl)t.tl=[];return t.tl;}
function ttArrowActive(a){return a.week===ttWeekStart();}
function ttPruneArrows(){const t=getTT();if(!t.tl||!t.tl.length)return;const keep=t.tl.filter(ttArrowActive);if(keep.length!==t.tl.length){t.tl=keep;LSset("g16_tt",t);}}
function ttMode(m){TT_MODE=(TT_MODE===m)?"view":m;TT_SEL=null;refresh();}
function ttCellClick(d,p){
  if(TT_MODE==="view"){ttEdit(d,p);return;}          /* 浏览模式：点格编辑 */
  if(TT_SEL===null){TT_SEL={d,p};toast(TT_MODE==="swap"?("已选 "+d+" "+p+" · 再点一节交换"):("已选调课 "+d+" "+p+" · 再点一节"));refresh();return;}
  if(TT_SEL.d===d&&TT_SEL.p===p){TT_SEL=null;refresh();return;}  /* 点同一格取消选择 */
  const a=TT_SEL;TT_SEL=null;
  if(TT_MODE==="swap")ttSwapCells(a,{d,p});else ttAddArrow(a,{d,p});
}
/* 对调：两节课内容（科目+教师）永久互换，写入本设备并随云端发布同步；同时记录配对用于高亮标记 */
function ttSwapCells(a,b){const t=getTT();
  const ca=(t.grid[a.d]&&t.grid[a.d][a.p])||null, cb=(t.grid[b.d]&&t.grid[b.d][b.p])||null;
  if(!t.grid[a.d])t.grid[a.d]={};if(!t.grid[b.d])t.grid[b.d]={};
  t.grid[a.d][a.p]=cb;t.grid[b.d][b.p]=ca;
  if(!t.swaps)t.swaps=[];
  t.swaps=t.swaps.filter(x=>!((x.a.d==a.d&&x.a.p==a.p)||(x.a.d==b.d&&x.a.p==b.p)||(x.b.d==a.d&&x.b.p==a.p)||(x.b.d==b.d&&x.b.p==b.p)));
  t.swaps.push({a:{d:a.d,p:a.p},b:{d:b.d,p:b.p}});
  LSset("g16_tt",t);toast("🔁 已对调 "+a.d+a.p+" ↔ "+b.d+b.p);refresh();}
/* 调课：在两节间标注双向箭头（内容不动），按周存储，下周一自动消失 */
function ttAddArrow(a,b){
  ttPruneArrows();
  const t=getTT();if(!t.tl)t.tl=[];
  const kA=a.d+"|"+a.p,kB=b.d+"|"+b.p;
  if(t.tl.some(x=>(x.a.d+"|"+x.a.p===kA&&x.b.d+"|"+x.b.p===kB)||(x.a.d+"|"+x.a.p===kB&&x.b.d+"|"+x.b.p===kA))){toast("这两节已标注调课");refresh();return;}
  t.tl.push({a:{d:a.d,p:a.p},b:{d:b.d,p:b.p},week:ttWeekStart()});
  LSset("g16_tt",t);toast("🔀 已标注本周调课（下周一自动消失）");refresh();}
function ttClearTl(){const t=getTT();if(!t.tl)t.tl=[];if(!t.tl.length){toast("本周无调课标注");return;}t.tl=[];LSset("g16_tt",t);toast("已清除全部调课箭头");refresh();}
function arrowHead(x,y,ang,color){const h=15,w=0.5;const x1=x-h*Math.cos(ang-w),y1=y-h*Math.sin(ang-w),x2=x-h*Math.cos(ang+w),y2=y-h*Math.sin(ang+w);return `<path d="M${x},${y} L${x1},${y1} L${x2},${y2} Z" fill="${color}"/>`;}
/* 在课表上绘制调课双向箭头：与现在线同坐标系（内容坐标，含 scrollLeft/Top），随横向滚动一起移动 */
function ttDrawArrows(){
  const wrap=document.querySelector(".tt-wrap");if(!wrap)return;
  const svg=document.getElementById("ttArrows");if(!svg)return;
  const tbl=wrap.querySelector(".tt-grid");if(!tbl)return;
  const wr=wrap.getBoundingClientRect(),sl=wrap.scrollLeft,st=wrap.scrollTop;
  const center=dp=>{const el=wrap.querySelector(`.tt-cell[data-d="${dp.d}"][data-p="${dp.p}"]`);if(!el)return null;const r=el.getBoundingClientRect();return{x:r.left-wr.left+sl+r.width/2,y:r.top-wr.top+st+r.height/2};};
  ttPruneArrows();
  const t=getTT();const swapsAll=t.swaps||[];
  const arrows=ttArrowsAll().filter(ttArrowActive);
  svg.setAttribute("width",tbl.offsetWidth);svg.setAttribute("height",tbl.offsetHeight);
  svg.setAttribute("viewBox",`0 0 ${tbl.offsetWidth} ${tbl.offsetHeight}`);
  const col="#ef4444";let s="";
  /* 对调（永久互换）：紫色虚线连接两节，一眼看出配对 */
  const vcol="#7c3aed";
  swapsAll.forEach(pr=>{const A=center(pr.a),B=center(pr.b);if(!A||!B)return;
    s+=`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${vcol}" stroke-width="2.5" stroke-dasharray="7 5" opacity=".75"/>`;
  });
  arrows.forEach(a=>{const A=center(a.a),B=center(a.b);if(!A||!B)return;
    const dx=B.x-A.x,dy=B.y-A.y,dist=Math.hypot(dx,dy)||1,ux=dx/dist,uy=dy/dist,m=28;
    const ax=A.x+ux*m,ay=A.y+uy*m,bx=B.x-ux*m,by=B.y-uy*m,ang=Math.atan2(dy,dx);
    /* 白色光晕底，保证红色箭头在任意颜色格子上都醒目 */
    s+=`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`;
    s+=arrowHead(ax,ay,ang+Math.PI,"#fff")+arrowHead(bx,by,ang,"#fff");
    s+=`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${col}" stroke-width="6" stroke-linecap="round"/>`;
    s+=arrowHead(ax,ay,ang+Math.PI,col)+arrowHead(bx,by,ang,col);
    const mx=(ax+bx)/2,my=(ay+by)/2;
    s+=`<g transform="translate(${mx},${my})"><circle r="12" fill="#fff" stroke="${col}" stroke-width="2.5"/><text x="0" y="5" text-anchor="middle" font-size="13" font-weight="800" fill="${col}">调</text></g>`;
  });
  svg.innerHTML=s;
}
function ttEdit(d,p){const t=getTT();const cur=(t.grid[d]&&t.grid[d][p])||{};const m=document.getElementById("ttModal");
  const opts=[...SUBS,...TT_EXTRA].map(s=>`<option ${cur.subj===s?"selected":""}>${s}</option>`).join("");
  m.querySelector(".ttbody").innerHTML=`
    <div style="font-size:15px;font-weight:800;margin-bottom:12px">${d} · ${p}</div>
    <div style="display:flex;flex-direction:column;gap:9px">
      <select class="sel" id="ttSubSel">${opts}</select>
      <input class="sel" id="ttTch" placeholder="任课教师（可选）" value="${esc(cur.teacher||"")}">
    </div>
    <div style="display:flex;gap:8px;margin-top:14px">
      <button class="bigbtn" style="flex:1;background:#fff;color:#ef5350;border-color:#fecaca" onclick="ttClearCell('${d}','${p}')">清空</button>
      <button class="bigbtn" style="flex:2;background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;font-weight:700" onclick="ttSaveCell('${d}','${p}')">保存</button>
    </div>`;
  m.classList.add("show");
}
function ttSaveCell(d,p){const subj=document.getElementById("ttSubSel").value;const teacher=document.getElementById("ttTch").value.trim();const t=getTT();if(!t.grid[d])t.grid[d]={};if(subj==="空")t.grid[d][p]=null;else t.grid[d][p]={subj,teacher};LSset("g16_tt",t);document.getElementById("ttModal").classList.remove("show");toast("🗓 已保存");refresh();}
function ttClearCell(d,p){const t=getTT();if(t.grid[d])t.grid[d][p]=null;LSset("g16_tt",t);document.getElementById("ttModal").classList.remove("show");refresh();}
async function ttReset(){if(!await cfmWait("确定清空整张课程表？"))return;const d=ttDefault();LSset("g16_tt",d);TT_FOCUS=null;refresh();}
async function ttCopyDay(){const t=getTT();const from=await cfmPrompt({title:'复制课表',msg:'复制哪一天？（如：周一）',input:t.days[0]||"周一",ok:'下一步'});if(from===null)return;if(!t.grid[from]){cfmNotice("未找到该天");return;}const to=await cfmPrompt({title:'复制到',msg:'复制到哪一天？（如：周二）',input:t.days[1]||"周二",ok:'确认复制'});if(to===null)return;if(!t.grid[to]){cfmNotice("未找到目标天");return;}t.grid[to]=JSON.parse(JSON.stringify(t.grid[from]));LSset("g16_tt",t);toast(`已复制 ${from} → ${to}`);refresh();}

/* ---------- 作息时间表（数据来自 DATA.meta.sched，随《作息时间表》文件更新） ---------- */
let ZX_TIMER=null;
/* ---------- 值日表（16班纸质值日表录入；本机覆盖层支持直接换人/已扫打卡）---------- */
function dutyOv(){const o=LS("g16_duty_ov",{});return (o&&typeof o==="object"&&!Array.isArray(o))?o:{};}
function dutyOvSave(o){LSset("g16_duty_ov",o);}
function dutyDays(){const o=dutyOv();return Array.isArray(o.days)&&o.days.length?o.days:((DATA.meta&&DATA.meta.duty&&DATA.meta.duty.days)||[]);}
function dutyTodayIdx(){return (new Date().getDay()+6)%7;}   /* 周一0 … 周日6 */
function dutyDoneList(){const o=dutyOv(),dd=o.done||{};const a=dd[todayStr()];return Array.isArray(a)?a:[];}
function dutyLocalRefresh(){
  const tb=document.getElementById("dutyTodayBox");if(tb)tb.innerHTML=dutyTodayHTML();
  const wrap=document.querySelector(".duty-wrap");if(wrap)wrap.innerHTML=dutyTableHTML();
  const tool=document.getElementById("dutyTool");if(tool)tool.innerHTML=dutyToolHTML();
}
function dutyTodayHTML(){
  const d=DATA.meta&&DATA.meta.duty;if(!d||!d.days||!d.days.length)return "";
  const row=dutyDays()[dutyTodayIdx()],done=dutyDoneList();
  if(!row)return "";
  const all=d.projects.length;
  let h=`<div class="duty-today" id="dutyTodayBox"><div class="duty-today-hd"><span>🧹 今日值日 · ${esc(row.d)}</span><span style="font-size:12px;color:#64748b">已扫 <b style="color:#16a34a">${done.length}</b>/${all}</span></div>`;
  d.projects.forEach((p,pi)=>{
    const on=done.indexOf(pi)>=0;
    h+=`<div class="duty-today-row"><span style="font-weight:800;color:#3730a3">${esc(p.short||p.name)}</span>`
      +`<span class="dt-nm">${(row.names[pi]||[]).map(esc).join("、")||"（空）"}</span>`
      +`<button class="dt-done${on?" on":""}" onclick="dutyToggleDone(${pi})">${on?"✓ 已扫":"○ 未扫"}</button></div>`;
  });
  h+=`</div>`;return h;
}
function dutyToggleDone(pi){
  const o=dutyOv();if(!o.done||typeof o.done!=="object")o.done={};
  const k=todayStr(),a=Array.isArray(o.done[k])?o.done[k].slice():[],i=a.indexOf(pi);
  if(i>=0)a.splice(i,1);else a.push(pi);
  o.done[k]=a;dutyOvSave(o);dutyLocalRefresh();
}
function dutyDoneAll(){
  const o=dutyOv();if(!o.done||typeof o.done!=="object")o.done={};
  const d=DATA.meta&&DATA.meta.duty;
  o.done[todayStr()]=d?d.projects.map((_,i)=>i):[];
  dutyOvSave(o);dutyLocalRefresh();
}
function dutyToolHTML(){
  if(!dutyOv().days)return "";
  return `<button class="sel" style="background:#fff;border:1.5px solid #e2e8f0;cursor:pointer;min-height:36px;font-size:13px" onclick="dutyReset()">↺ 恢复纸质原表</button>`;
}
async function dutyEditCell(di,pi){
  const d=DATA.meta&&DATA.meta.duty;if(!d)return;
  const days=dutyDays(),row=days[di];if(!row)return;
  const cur=(row.names[pi]||[]).join("、");
  const v=await cfmPrompt({title:`${row.d} · ${d.projects[pi].short||d.projects[pi].name}`,
    msg:"修改本项值日人员（多人用顿号或逗号分隔，留空清空）",input:cur});
  if(v===null)return;
  const names=String(v).split(/[、,，;；\s]+/).map(s=>s.trim()).filter(Boolean);
  const o=dutyOv();
  o.days=days.map(r=>({d:r.d,names:r.names.map(a=>a.slice())}));
  o.days[di].names[pi]=names;
  dutyOvSave(o);dutyLocalRefresh();
}
function dutyReset(){
  cfmAsk({title:"恢复原始值日表",msg:"将撤销本机所有换人修改，恢复纸质表录入的原名单。今日「已扫」打卡保留。",icon:"↺",ok:"确认恢复"},()=>{
    const o=dutyOv();delete o.days;dutyOvSave(o);dutyLocalRefresh();
  });
}
function dutyTableHTML(){
  const d=DATA.meta&&DATA.meta.duty;
  const rosterSet=new Set(roster()),unv=new Set(d.unverified||[]),today=dutyTodayIdx(),done=dutyDoneList();
  const nm=n=>{
    const ok=rosterSet.has(n),warn=unv.has(n)||!ok;
    const label=warn?`<span title="未在花名册中找到，请核对纸质表">${esc(n)} ⚠</span>`:esc(n);
    return `<span class="duty-nm${warn?" duty-nm-warn":""}" onclick="event.stopPropagation();dutyJump('${esc(n)}')">${label}</span>`;
  };
  let h=`<table class="duty-tbl"><thead><tr><th>项目</th>${d.projects.map(p=>`<th title="${esc(p.name)}">${esc(p.short||p.name)}${p.sub?`<div class="duty-sub">${esc(p.sub)}</div>`:""}</th>`).join("")}</tr></thead><tbody>`;
  dutyDays().forEach((row,di)=>{
    h+=`<tr${di===today?' class="today"':''}><th>${esc(row.d)}</th>`;
    row.names.forEach((cell,pi)=>{
      h+=`<td class="duty-cell-edit" title="点击修改本格人员" onclick="dutyEditCell(${di},${pi})">${di===today&&done.indexOf(pi)>=0?'<span class="dt-ok">✓</span>':''}${cell.map(nm).join("")}</td>`;
    });
    h+=`</tr>`;
  });
  return h+`</tbody></table>`;
}
function vDuty(){
  const d=DATA.meta&&DATA.meta.duty;
  if(!d||!d.days||!d.days.length)return `<div class="card"><h3>🧹 值日表</h3><div class="empty">本班暂无值日表数据</div></div>`;
  return `<div class="card"><h3>🧹 ${CLS} · 值日表</h3>
    ${dutyTodayHTML()}
    <div class="note" style="margin:4px 0 10px">点单元格可换人 · 点名字跳一生一档 · <b>⚠</b> 黄底=花名册未找到，请核对纸质表</div>
    <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap"><span id="dutyTool">${dutyToolHTML()}</span><button class="sel" style="background:#fff;border:1.5px solid #e2e8f0;cursor:pointer;min-height:36px;font-size:13px" onclick="dutyDoneAll()">✅ 全部标记已扫</button></div>
    <div class="duty-wrap">${dutyTableHTML()}</div></div>
    <div class="card"><h3>📌 值日备注</h3><ul class="duty-notes">${d.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul></div>`;
}
function dutyJump(n){
  if(!roster().includes(n)){toast("花名册未找到："+n+"（请先核对值日表姓名）");return;}
  CUR_STU=n;go("pf");
}
function vZuoxi(){
  const sc=SCHED_WORK||(DATA.meta&&DATA.meta.sched)||null;
  if(!sc)return `<div class="card"><h3>🕐 作息时间表</h3><div class="note">暂无作息数据</div></div>`;
  let h=`<div class="card"><h3>🕐 ${esc(sc.title)}</h3>
    <div class="zx-phase">当前：<b id="zxPhase">—</b></div>
    <div class="note" style="margin:6px 0 12px">${esc(sc.subtitle)} · 红色高亮为<b>当前进行中</b>时段，每30秒自动刷新</div>`;
  if(cloudBase()) h+=`<div class="toolbar" style="margin:0 0 10px;display:flex;gap:8px"><button class="sel" onclick="openZx()" style="background:linear-gradient(135deg,var(--c1),var(--c2));color:#fff;border:none;cursor:pointer;min-height:42px">✏️ 作息管理 · 发布到云端</button></div>`;
  sc.groups.forEach(g=>{
    h+=`<div class="zx-grp"><div class="zx-pr">${esc(g.period)}</div><div class="zx-list">`;
    g.items.forEach(it=>{
      h+=`<div class="zx-row" data-s="${it.s==null?"":it.s}" data-e="${it.e==null?"":it.e}">
        <span class="zx-name">${esc(it.name)}</span>
        <span class="zx-time">${esc(it.time)}</span>
        <span class="zx-now">进行中</span>
      </div>`;
    });
    h+=`</div></div>`;
  });
  if(sc.notes&&sc.notes.length) h+=`<div class="zx-notes" style="margin:10px 2px 0;padding:8px 10px;border-radius:8px;background:rgba(148,163,184,.12);font-size:12px;line-height:1.7;opacity:.82">${sc.notes.map(n=>esc(n)).join("<br>")}</div>`;
  h+=`</div>`;
  if(ZX_TIMER)clearInterval(ZX_TIMER);
  ZX_TIMER=setInterval(zxTick,30000);
  setTimeout(zxTick,30);
  return h;
}
function zxTick(){
  const rows=[...document.querySelectorAll(".zx-row")];if(!rows.length)return;
  const now=new Date(),nm=now.getHours()*60+now.getMinutes();
  const pts=rows.map(r=>({s:r.dataset.s?Number(r.dataset.s):null,e:r.dataset.e?Number(r.dataset.e):null}));
  let active=-1;
  for(let i=0;i<pts.length;i++){
    const s=pts[i].s;if(s==null)continue;
    let e=pts[i].e;
    if(e==null){for(let j=i+1;j<pts.length;j++){if(pts[j].s!=null){e=pts[j].s;break;}}if(e==null)e=1440;}
    if(nm>=s&&nm<e){active=i;break;}
  }
  rows.forEach((r,i)=>r.classList.toggle("now",i===active));
  const tag=document.getElementById("zxPhase");
  if(tag)tag.textContent=active>=0?rows[active].querySelector(".zx-name").textContent:"（非作息时段）";
}


/* 全局禁用长按复制 / 右键菜单（输入框等表单元素除外，仍可选中输入） */
document.addEventListener("contextmenu",e=>{ const t=e.target; if(t&&t.id==='imgPreviewImg') return;  /* 导出图预览：放行长按存相册 */ if(!(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)&&!t.readOnly)) e.preventDefault(); });

/* 启动 */
window.addEventListener("DOMContentLoaded",boot);