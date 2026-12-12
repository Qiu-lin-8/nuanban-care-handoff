"""WarmCare shared workspace. One serialized transaction per institution, versioned snapshots."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.middleware.gzip import GZipMiddleware

ROOT = Path(__file__).resolve().parents[1]
DB = os.getenv("CARE_DB", str(Path.home() / ".nuanban-care.sqlite3"))
PG = DB.startswith(("postgres://", "postgresql://"))
app = FastAPI(title="暖伴")
app.add_middleware(GZipMiddleware, minimum_size=2048)


def ensure(ok, msg="请核对填写的内容", status=400):
    if not ok:
        raise HTTPException(status, msg)


def uid():
    return secrets.token_hex(10)


def now():
    return int(time.time() * 1000)


def today():
    return date.today().isoformat()


def clock():
    return datetime.now().strftime("%H:%M")


def pack(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def text(d, key, length=150, optional=False):
    value = d.get(key, "")
    ensure(isinstance(value, (str, int)))
    s = str(value).strip()
    ensure((s or optional) and len(s) <= length and not any(c in s for c in "<>"), "请检查必填项、长度和特殊字符")
    return s


def integer(x, low=0, high=1):
    ensure(str(x).isdigit() and len(str(x)) < 8 and low <= int(x) <= high, "请核对数字范围")
    return int(x)


def valid_date(s):
    try:
        return date.fromisoformat(s).isoformat()
    except (ValueError, TypeError):
        raise HTTPException(400, "日期无效")


def at(s):
    ensure(isinstance(s,str) and (not s or re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", s)), "时间无效")
    return s


def item(rows, key, field="id"):
    r = next((r for r in rows if r[field] == key), None)
    ensure(r, "对象不存在或已变化，请刷新", 404)
    return r


def password_hash(pwd, salt):
    ensure(isinstance(pwd, str) and 8 <= len(pwd) <= 128, "密码长度需为 8–128 位")
    return hashlib.pbkdf2_hmac("sha256", pwd.encode(), salt.encode(), 350000).hex()


@contextmanager
def transaction():
    if PG:
        import psycopg
        conn = psycopg.connect(DB)
    else:
        conn = sqlite3.connect(DB,timeout=12)
        conn.execute("BEGIN IMMEDIATE")
    try:
        yield lambda sql,*args: conn.execute(sql.replace("?","%s") if PG else sql,args)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def account(q,org,role,login,pwd,subject="",user=None):
    ensure(re.fullmatch(r"[a-zA-Z0-9_.-]{2,48}", login), "请使用 2–48 位英文、数字、点、横线或下划线作账号")
    exists=q("select id from accounts where login=?",login.lower()).fetchone()
    ensure(not exists or exists[0]==user,"账号已使用")
    if user and not pwd:
        q("update accounts set login=? where id=? and org=?",login.lower(),user,org)
        return user
    salt=uid()
    digest=password_hash(pwd,salt)
    if user:
        q("update accounts set login=?,salt=?,digest=? where id=? and org=?",login.lower(),salt,digest,user,org)
        q("delete from sessions where account=?",user)
        return user
    i=uid()
    q("insert into accounts values(?,?,?,?,?,?,?)",i,org,role,login.lower(),subject,salt,digest)
    return i


def empty(name):
    return dict(org=name,people=[],staff=[],beds=[],records=[],calls=[],tasks=[],messages=[],plans=[],
                handoffs=[],audit=[],revision=1,day=today(),demo=False)


def record(p,by,kind,value,n=0,source="护理记录",**kw):
    row=dict(id=uid(),bed=p["id"],by=by,kind=kind,quote=value,text=value,n=n,date=today(),time=clock(),
             source=source,versions=[],created=now(),code=p["code"],room=p["room"],public=False)
    row.update(kw)
    return row


def newtask(bed,title,owner,when="",ref="",**extra):
    return dict(id=uid(),bed=bed,title=title,owner=owner,by=owner,date=today(),time=when,created=now(),
                ref=ref,done="",log=[],**extra)


def generate(d):
    for pl in d["plans"]:
        if pl["active"] and pl.get("last")!=today():
            d["tasks"].insert(0,newtask(pl["bed"],pl["title"],pl["owner"],pl["time"],plan=pl["id"]))
            pl["last"]=today()
    d["day"]=today()


def seed(q):
    d=empty("暖阳颐养中心")
    d["demo"]=True
    pwd="WarmDemo26"
    account(q,"demo","admin","manager",pwd)
    for j,(login,name) in enumerate(zip(["day","day2","night","night2"],["周晓梅","李秀兰","陈雨晴","刘建国"])):
        staff_id=account(q,"demo","care",login,pwd)
        d["staff"].append(dict(id=staff_id,login=login,name=name,shift="日班" if j<2 else "晚班",group=j%2,active=True))
    people=json.loads((ROOT/"server/people.json").read_text(encoding="utf8"))
    for photo,(code,name,age,room,level,like,habit,contact) in enumerate(people):
        group=photo//6
        owner=d["staff"][group]["id"]
        pid=uid()
        p=dict(id=pid,name=name,code=str(code),room=str(room),level=level,age=age,photo=photo,like=like,habit=habit,
               contact=contact,shared=not photo,active=True,group=group,admitted=(date.today()-timedelta(days=42)).isoformat())
        d["people"].append(p)
        d["beds"].append(dict(room=str(room),code=str(code)))
        for offset in range(29,-1,-1):
            dt=date.today()-timedelta(days=offset)
            def add(tm,k,t,n=0):
                r=record(p,owner,k,t,n,"示例记录",date=dt.isoformat(),time=tm,
                         created=int(datetime.fromisoformat(dt.isoformat()+"T"+tm).timestamp()*1000),
                         public=k in ("meal","water","walk","sleep"))
                d["records"].append(r)
                return r["id"]
            x=(offset*7+photo*3)%11
            add("06:50","sleep","夜间睡眠",440+x*5)
            add("07:50","water","温水",200)
            add("08:10","meal","早餐 · 小米粥和鸡蛋" if not photo else "早餐 · 大部分")
            if code!=9:
                add("09:00","walk","花园散步" if photo%2==0 else "大厅活动",15+5*(x%4))
            add("09:20","water","温水",150+25*(photo%4))
            if offset:
                add("11:45","meal","午餐 · 大部分")
                add("13:20","water","温水",200+25*x)
                add("15:10","water","温水",150+25*(x%3))
                add("17:20","meal","晚餐 · 半碗" if not photo and offset<=2 else "晚餐 · 大部分")
        if photo==0:
            for role in ("family","elder"):
                account(q,"demo",role,role,pwd,pid)
            d["messages"].append(dict(id=uid(),bed=pid,text="妈妈喜欢听豫剧，周日想和她视频。",created=now(),reply=""))
        if photo in (0,3,10):
            d["plans"].append(dict(id=uid(),bed=pid,owner=owner,active=True,title={0:"记录晚餐情况",3:"陪同散步",10:"确认家属视频时间"}[photo],time={0:"17:30",3:"10:30",10:"17:00"}[photo]))
    d["beds"].append(dict(room="103",code="13"))
    generate(d)
    return d


def setup():
    with transaction() as q:
        q("create table if not exists homes(id text primary key,rev integer,doc text,workday text)")
        q("create table if not exists accounts(id text primary key,org text,role text,login text unique,subject text,salt text,digest text)")
        q("create table if not exists sessions(token text primary key,account text,expires bigint)")
        q("create table if not exists requests(org text,caller text,rid text,primary key(org,caller,rid))")
        if not q("select id from homes where id='demo'").fetchone():
            q("insert into homes values(?,?,?,?)","demo",1,pack(seed(q)),today())


@app.on_event("startup")
def startup():
    setup()


@app.post("/api/auth")
def auth(req:dict):
    with transaction() as q:
        mode=req.get("mode")
        login=text(req,"login",48).lower()
        if mode=="register":
            org=uid()
            i=account(q,org,"admin",login,req.get("password"))
            q("insert into homes values(?,?,?,?)",org,1,pack(empty(text(req,"org",48))),today())
        else:
            row=q("select id,org,salt,digest from accounts where login=?",login).fetchone()
            ensure(row and ((mode=="demo" and row[1]=="demo") or
                    hmac.compare_digest(password_hash(req.get("password"),row[2]),row[3])),"账号或密码不正确",401)
            i=row[0]
        token=secrets.token_urlsafe(36)
        q("delete from sessions where expires<?",now())
        q("insert into sessions values(?,?,?)",hashlib.sha256(token.encode()).hexdigest(),i,now()+43200000)
        return {"token":token}


def token_hash(header):
    return hashlib.sha256(header.removeprefix("Bearer ").encode()).hexdigest()


def identity(q,header):
    a=q("""select a.id,a.org,a.role,a.subject,a.login from accounts a join sessions s
        on s.account=a.id where token=? and expires>?""",token_hash(header),now()).fetchone()
    ensure(a,"请重新登录",401)
    return dict(zip(("id","org","role","bed","login"),a))


@app.post("/api/logout")
def logout(authorization:str=Header("")):
    with transaction() as q:
        q("delete from sessions where token=?",token_hash(authorization))
    return {}


def check_user(d,a):
    if a["role"]=="care":
        s=item(d["staff"],a["id"])
        ensure(s["active"],"账号已停用",403)
        a.update(group=s["group"],name=s["name"],shift=s["shift"])
    if a["role"] in ("family","elder"):
        p=item(d["people"],a["bed"])
        ensure(p["active"] and (a["role"]=="elder" or p["shared"]),"该档案已离院或授权已撤销",403)


def visible(d,a):
    role=a["role"]
    info=dict(me=a,org=d["org"],revision=d["revision"],demo=d["demo"])
    if role=="admin":
        return {**d,**info}
    if role in ("family","elder"):
        p=item(d["people"],a["bed"])
        family=role=="family"
        info.update(people=[{k:p[k] for k in ("id","name","photo","age","code","room")}],
            calls=[] if family else [c for c in d["calls"] if c["bed"]==p["id"]],
            messages=[m for m in d["messages"] if m["bed"]==p["id"]] if family else [],
            records=[{k:r[k] for k in ("id","kind","text","date","time","n")} for r in d["records"]
                     if r["public"] and r["bed"]==p["id"]] if family else [])
        return info
    people=[p for p in d["people"] if p["active"] and p["group"]==a["group"]]
    ids={p["id"] for p in people}
    info["people"]=people
    info["staff"]=[{k:v for k,v in s.items() if k!="login"} for s in d["staff"] if s["group"]==a["group"]]
    for key in ("tasks","records","calls","plans","messages"):
        info[key]=[r for r in d[key] if r["bed"] in ids]
    info["handoffs"]=[]
    for h in d["handoffs"]:
        if a["id"] in (h["to"],h["sender"]):
            items={k:[r for r in rows if r["bed"] in ids] for k,rows in h["items"].items()}
            info["handoffs"].append({**h,"items":items,"notes":h["notes"] if h["group"]==a["group"] else ""})
    return info


def resident(d,a,pid):
    p=item(d["people"],pid)
    ensure(p["active"] and (a["role"]=="admin" or p["group"]==a.get("group")),"无权访问该档案",403)
    return p


def employee(d,p,sid):
    s=item(d["staff"],sid)
    ensure(s["active"] and s["group"]==p["group"],"请选择该长辈所在组的在岗护理员")
    return s


def administration(q,d,a,k,b):
    org=a["org"]
    if k=="org":
        d["org"]=text(b,"name",48)
    elif k=="bed":
        code=str(integer(b.get("code"),1,9999))
        ensure(not any(x["code"]==code for x in d["beds"]),"床号已存在")
        d["beds"].append(dict(room=text(b,"room",24),code=code))
    elif k=="staff":
        user=b.get("id")
        active=b.get("active",True) is True
        group=integer(b.get("group"))
        login=text(b,"login",48)
        ensure(b.get("shift") in ("日班","晚班"))
        if user:
            s=item(d["staff"],user)
            if not active or group!=s["group"] or b["shift"]!=s["shift"]:
                ensure(not any(t["owner"]==user and not t["done"] for t in d["tasks"]) and
                       not any(pl["owner"]==user and pl["active"] for pl in d["plans"]) and
                       not any(c.get("owner")==user and c["status"]!="closed" for c in d["calls"]) and
                       not any(user in (h["to"],h["sender"]) and not h.get("receivedAt") for h in d["handoffs"]),
                       "请先安排待办、计划、求助和待签交接")
            if not active:
                q("delete from sessions where account=?",user)
        else:
            s={}
            d["staff"].append(s)
        i=account(q,org,"care",login,b.get("password"),user=user)
        s.update(id=i,login=login,group=group,shift=b["shift"],name=text(b,"name",30),active=active)
    elif k=="resident":
        code=str(integer(b.get("code"),1,9999))
        room=item(d["beds"],code,"code")["room"]
        ensure(not any(p["active"] and p["code"]==code and p["id"]!=b.get("id") for p in d["people"]),"床位已被占用")
        group=integer(b.get("group"))
        if b.get("id"):
            p=resident(d,a,b["id"])
            if group!=p["group"]:
                ensure(not any((t["bed"]==p["id"] and not t["done"]) for t in d["tasks"]) and
                       not any(pl["bed"]==p["id"] and pl["active"] for pl in d["plans"]) and
                       not any(c["bed"]==p["id"] and c["status"]!="closed" for c in d["calls"]),
                       "调整护理组前请处理未完成的任务、求助和计划")
            if code!=p["code"]:
                p.setdefault("moves",[]).append(dict(at=now(),old=p["code"],new=code))
        else:
            p=dict(id=uid(),active=True,shared=False,photo=len(d["people"])%12,admitted=today())
            d["people"].append(p)
        p.update(code=code,room=room,group=group,name=text(b,"name",30),age=integer(b.get("age"),1,130),
                 level=text(b,"level",12),**{field:text(b,field,250,True) for field in ("like","habit","contact")})
        return p["name"]+" · "+room+" 房 "+code+" 床"
    elif k=="exit":
        p=resident(d,a,b["id"])
        ensure(not any(c["bed"]==p["id"] and c["status"]!="closed" for c in d["calls"]),"离院前请处理未关闭的求助")
        p.update(active=False,shared=False,left=today())
        for pl in d["plans"]:
            if pl["bed"]==p["id"]:
                pl["active"]=False
        for t in d["tasks"]:
            if t["bed"]==p["id"] and not t["done"]:
                t.update(done="cancelled",result="离院取消")
        q("delete from sessions where account in (select id from accounts where org=? and subject=?)",org,p["id"])
        return p["name"]+" 已离院，原床 "+p["code"]
    elif k in ("bind","share","plan"):
        p=resident(d,a,b["bed"])
        if k=="bind":
            ensure(b["role"] in ("family","elder"))
            account(q,org,b["role"],text(b,"login",48),b["password"],p["id"])
        elif k=="share":
            p["shared"]=b["shared"] is True
            if not p["shared"]:
                q("delete from sessions where account in (select id from accounts where org=? and subject=? and role='family')",org,p["id"])
            return p["name"]+(" 开放授权" if p["shared"] else " 撤销授权")
        else:
            employee(d,p,b["owner"])
            ensure(at(b["time"]),"请选择计划时间")
            d["plans"].append(dict(id=uid(),bed=p["id"],owner=b["owner"],title=text(b,"title"),time=b["time"],active=True))
            generate(d)
    elif k=="togglePlan":
        pl=item(d["plans"],b["id"])
        employee(d,resident(d,a,pl["bed"]),pl["owner"])
        pl["active"]=not pl["active"]
        generate(d)
    elif k=="reassign":
        t=item(d["tasks"],b["id"])
        ensure(not t["done"],"任务已完成")
        s=employee(d,resident(d,a,t["bed"]),b["owner"])
        t["owner"]=s["id"]
        t["log"].append(dict(at=now(),by=s["id"],text="负责人转派"))
    else:
        raise HTTPException(403,"仅限对应角色操作")


def calls(d,a,k,b):
    if k=="call":
        ensure(a["role"]=="elder","仅限本人发起",403)
        kind=text(b,"kind",40)
        c=next((c for c in d["calls"] if c["bed"]==a["bed"] and c["kind"]==kind and c["status"]!="closed"),None)
        if not c:
            c=dict(id=uid(),bed=a["bed"],kind=kind,status="pending",created=now(),count=0,handler="",result="",log=[])
            d["calls"].insert(0,c)
        c["count"]+=1
        c["log"].append(dict(at=now(),text="发起呼叫" if c["count"]==1 else "再次呼叫"))
    else:
        ensure(a["role"]=="care","仅限护理员",403)
        c=item(d["calls"],b["id"])
        p=resident(d,a,c["bed"])
        prev,after,label={"take":("pending","accepted","已接单"),"arrive":("accepted","arrived","已到场"),
                          "closeCall":("arrived","closed","完成协助")}[k]
        ensure(c["status"]==prev and (k=="take" or c["owner"]==a["id"]),"求助已更新或由其他同事处理",409)
        c.update(status=after,owner=a["id"],handler=a["name"])
        c["log"].append(dict(at=now(),text=a["name"]+" · "+label))
        if k=="closeCall":
            c["result"]=text(b,"result",400)
            r=record(p,a["id"],"result",c["kind"]+" · "+c["result"],source="求助处理",call=c["id"])
            d["records"].insert(0,r)
            if b.get("follow"):
                d["tasks"].insert(0,newtask(p["id"],text(b,"follow",200),a["id"],ref=r["id"]))
    return c["kind"]+" · "+c["status"]


def snapshot(d,a):
    end=max((h["publishedAt"] for h in d["handoffs"] if h["sender"]==a["id"] and h.get("receivedAt") and not h.get("withdrawn")),default=0)
    ids={p["id"] for p in d["people"] if p["active"] and p["group"]==a["group"]}
    return dict(tasks=[dict(id=t["id"],bed=t["bed"],title=t["title"],date=t["date"],time=t["time"])
                      for t in d["tasks"] if not t["done"] and t["owner"]==a["id"] and t["bed"] in ids],
                records=[dict(id=r["id"],bed=r["bed"],kind=r["kind"],text=r["text"],version=len(r["versions"]))
                     for r in d["records"] if r["bed"] in ids and r.get("editor",r["by"])==a["id"] and
                     (r.get("revised",r["created"])>end if end else r["date"]==today() or r.get("revised"))],
                calls=[dict(id=c["id"],bed=c["bed"],kind=c["kind"],status=c["status"],count=c["count"])
                    for c in d["calls"] if c["bed"] in ids and c["status"]!="closed"])


def handoff(d,a,k,b):
    if k=="publish":
        peer=item(d["staff"],b["to"])
        ensure(peer["active"] and peer["group"]==a["group"] and peer["id"]!=a["id"],"请选择同组接班人")
        ensure(not any(h["sender"]==a["id"] and not h.get("receivedAt") for h in d["handoffs"]),"还有待签收的交接单")
        h=dict(id=uid(),version=len(d["handoffs"])+1,sender=a["id"],author=a["name"],group=a["group"],
               to=peer["id"],notes=text(b,"notes",400,True),publishedAt=now(),items=snapshot(d,a))
        d["handoffs"].append(h)
        return peer["name"]
    h=item(d["handoffs"],b["id"])
    ensure(not h.get("receivedAt"),"已处理")
    if k=="withdraw":
        ensure(a["id"]==h["sender"],"仅交班人可撤回",403)
        h.update(receivedAt=now(),receiver="已撤回",withdrawn=True)
        return
    ensure(a["id"]==h["to"],"请由指定接班人签收",403)
    latest=snapshot(d,item(d["staff"],h["sender"]))
    ensure(latest==h["items"],"交班后有事项变动，请交班人撤回并重新发布",409)
    ensure(not any(c.get("owner")==h["sender"] and c["status"]!="closed" for c in d["calls"]),
           "交班人仍在处理求助，请先完成协助后更新交接单")
    for x in latest["tasks"]:
        t=item(d["tasks"],x["id"])
        t["owner"]=a["id"]
        t["log"].append(dict(at=now(),by=a["id"],text="接班认领"))
    h.update(receivedAt=now(),receiver=a["name"])


def work(d,a,k,b):
    if k in ("publish","accept","withdraw"):
        return handoff(d,a,k,b)
    if k=="reply":
        m=item(d["messages"],b["id"])
        resident(d,a,m["bed"])
        m.update(reply=text(b,"text",300),answered=now())
        return
    if k=="profile":
        p=resident(d,a,b["id"])
        p.update(**{field:text(b,field,250,True) for field in ("like","habit","contact")},updated=a["name"]+" · "+today())
    elif k=="task":
        p=resident(d,a,b["bed"])
        employee(d,p,b["owner"])
        if b.get("ref"):
            ensure(item(d["records"],b["ref"])["bed"]==p["id"])
        t=newtask(p["id"],text(b,"title",200),b["owner"],at(b["time"]),b.get("ref",""))
        t.update(date=valid_date(b["date"]),by=a["id"])
        d["tasks"].insert(0,t)
    elif k=="finish":
        t=item(d["tasks"],b["id"])
        p=resident(d,a,t["bed"])
        ensure(not t["done"] and t["owner"]==a["id"],"任务已完成或归属已变化")
        r=record(p,a["id"],"result",text(b,"text",400),source="任务跟进",task=t["id"])
        d["records"].insert(0,r)
        complete(t,r,a)
    elif k=="shareRecord":
        r=item(d["records"],b["id"])
        p=resident(d,a,r["bed"])
        ensure(r["kind"] in ("water","meal","walk","sleep","clean","mood","result"),"仅可分享生活记录")
        ensure(p["shared"] or r["public"],"负责人尚未开放家属授权")
        r["public"]=not r["public"]
        return "分享" if r["public"] else "取消分享"
    elif k=="save":
        ensure(isinstance(b["rows"],list) and 1<=len(b["rows"])<=100)
        created=[]
        for raw in b["rows"]:
            p=resident(d,a,raw["bed"])
            kind=raw["kind"]
            ensure(kind in "meal water walk sleep bp temp stool urine clean mood rounds event note".split())
            numeric=kind in ("water","sleep","walk")
            n=integer(raw["n"],1,10000 if kind=="water" else 1440) if numeric else 0
            value=text(raw,"text",500,numeric)
            date_str=valid_date(raw["date"])
            ensure(date_str<=today() and at(raw["time"]),"请核对照护时间")
            changes=dict(n=n,text=value,date=date_str,time=raw["time"],reviewFlag=raw.get("reviewFlag") is True,public=False)
            if b.get("correction"):
                r=item(d["records"],b["correction"])
                ensure(len(b["rows"])==1 and r["bed"]==p["id"] and r["kind"]==kind and
                       len(r["versions"])==b.get("version"),"原记录已变化，请重新核对",409)
                r["versions"].append({k:v for k,v in r.items() if k!="versions"})
                r.update(changes,editor=a["id"],revised=now())
            else:
                r=record(p,a["id"],kind,value,source=text(raw,"source",30),quote=text(raw,"quote",600))
                r.update(changes)
                d["records"].insert(0,r)
            created.append(r)
        if b.get("task"):
            t=item(d["tasks"],b["task"])
            r=next((x for x in created if x["bed"]==t["bed"]),None)
            ensure(r and not t["done"] and t["owner"]==a["id"] and not b.get("correction"),"请核对任务")
            complete(t,r,a)
        if b.get("follow"):
            r=next((r for r in created if r["kind"]=="event"),created[0])
            d["tasks"].insert(0,newtask(r["bed"],text(b,"follow",200),a["id"],at(b.get("due","")),r["id"]))
        return str(len(created))+" 条 · "+p["name"]
    else:
        raise HTTPException(403,"不可执行此操作")


def complete(t,r,a):
    t.update(done=r["id"],result=r["text"] or str(r["n"]))
    t["log"].append(dict(at=now(),by=a["id"],text=t["result"]))


def persist(q,org,d):
    d["revision"]+=1
    q("update homes set doc=?,rev=?,workday=? where id=?",pack(d),d["revision"],d["day"],org)


@app.get("/api/state")
def state(since:int=-1,authorization:str=Header("")):
    with transaction() as q:
        a=identity(q,authorization)
        rev,wd=q("select rev,workday from homes where id=?",a["org"]).fetchone()
        if since==rev and wd==today():
            return Response(status_code=204)
        d=json.loads(q("select doc from homes where id=?"+(" for update" if PG else ""),a["org"]).fetchone()[0])
        check_user(d,a)
        if d["day"]!=today():
            generate(d)
            persist(q,a["org"],d)
        return visible(d,a)


LABELS=dict(org="机构设置",bed="新增床位",staff="人员配置",resident="入住及档案",exit="离院",bind="绑定账号",
            share="授权设置",plan="制定计划",togglePlan="调整计划",reassign="任务转派",call="床旁求助",take="响应",
            arrive="到场",closeCall="完成求助",reply="回复家属",message="家属留言",profile="编辑档案",task="新增任务",
            finish="完成任务",save="照护记录",shareRecord="生活动态",publish="发布交接",accept="签收交接",withdraw="撤回交接")


@app.post("/api/action")
def action(req:dict,authorization:str=Header("")):
    with transaction() as q:
        a=identity(q,authorization)
        org=a["org"]
        k=text(req,"action",30)
        rid=text(req,"rid",100)
        b=req.get("payload",{})
        ensure(isinstance(b,dict) and k in LABELS)
        d=json.loads(q("select doc from homes where id=?"+(" for update" if PG else ""),org).fetchone()[0])
        check_user(d,a)
        if q("select 1 from requests where org=? and caller=? and rid=?",org,a["id"],rid).fetchone():
            return {"ok":True}
        if k in ("publish","accept","resident","staff","shareRecord","exit","profile") and "rev" in req:
            ensure(d["revision"]==req["rev"],"期间有更新，请刷新核对后重试",409)
        if d["day"]!=today():
            generate(d)
        extra=""
        try:
            if k in ("call","take","arrive","closeCall"):
                extra=calls(d,a,k,b)
            elif a["role"]=="admin":
                extra=administration(q,d,a,k,b)
            elif a["role"]=="care":
                extra=work(d,a,k,b)
            elif k=="message" and a["role"]=="family":
                d["messages"].insert(0,dict(id=uid(),bed=a["bed"],text=text(b,"text",500),created=now(),reply=""))
            else:
                raise HTTPException(403,"当前身份无法操作")
        except (ValueError,TypeError,KeyError,AttributeError):
            raise HTTPException(400,"请检查参数和档案内容")
        d["audit"].insert(0,dict(at=now(),actor=a.get("name",a["login"]),text=LABELS[k]+" "+(extra or ""),ref=b.get("id") or b.get("bed") or ""))
        q("insert into requests values(?,?,?)",org,a["id"],rid)
        persist(q,org,d)
        return {"ok":True}


@app.get("/")
def index():
    return FileResponse(ROOT/"index.html", headers={"Cache-Control":"no-store"})


@app.get("/{path:path}")
def static(path:str):
    ensure(re.fullmatch(r"(?:[\w-]+\.(?:css|js|html)|assets/[\w./-]+\.(?:svg|png|jpg))",path)
           and ".." not in path and (ROOT/path).is_file(),"未找到该资源",404)
    return FileResponse(ROOT/path,headers={"Cache-Control":"no-cache"})

