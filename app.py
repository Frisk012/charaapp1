import sqlite3
from datetime import date, datetime, time, timedelta
from pathlib import Path
import pandas as pd
import streamlit as st

st.set_page_config(page_title="まなび冒険ノート", page_icon="📚", layout="wide")
st.markdown("""<style>.stApp{background:#f8fafc} h1,h2,h3{color:#27446b} div[data-testid='stMetric']{background:white;border-radius:14px;padding:12px}</style>""", unsafe_allow_html=True)
DB = Path(__file__).with_name('study.db')
SUBJECTS=['算数','国語','理科','社会','その他']
STORIES=['森の入口で、小さな地図を見つけた。今日の一歩が冒険の始まり！','橋を渡ると、星のかけらが光った。こつこつ進むってすごい！','丘の上に新しい道が見えた。休憩も冒険の大切な時間だよ。','宝箱には「続ける力」と書かれたバッジが入っていた！']

def connect():
    c=sqlite3.connect(DB,check_same_thread=False)
    c.row_factory=sqlite3.Row
    return c

def init():
    with connect() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY,subject TEXT,title TEXT,minutes INTEGER,priority TEXT,day TEXT,start TEXT,status TEXT DEFAULT '未着手');
        CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,day TEXT,title TEXT,kind TEXT,start TEXT,end TEXT);
        CREATE TABLE IF NOT EXISTS scores(id INTEGER PRIMARY KEY,day TEXT,name TEXT,subject TEXT,score REAL,max_score REAL,deviation REAL,rank INTEGER);
        CREATE TABLE IF NOT EXISTS papers(id INTEGER PRIMARY KEY,school TEXT,year INTEGER,subject TEXT,score REAL,max_score REAL,passing REAL,day TEXT);
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
        CREATE TABLE IF NOT EXISTS stories(id INTEGER PRIMARY KEY,body TEXT,unlocked TEXT);
        """)

def query(sql,args=()):
    with connect() as c:return [dict(r) for r in c.execute(sql,args).fetchall()]

def execute(sql,args=()):
    with connect() as c:c.execute(sql,args)

def setting(key,default):
    rows=query('SELECT value FROM settings WHERE key=?',(key,))
    return rows[0]['value'] if rows else str(default)

def cap(day):
    d=date.fromisoformat(day)
    kind='weekend' if d.weekday()>=5 else 'weekday'
    if query('SELECT id FROM events WHERE day=? AND kind=?',(day,'塾')):kind='cram'
    return int(setting(kind,300 if kind=='weekend' else 120))

def planned(day):
    return sum(x['minutes'] for x in query("SELECT minutes FROM tasks WHERE day=? AND status!='スキップ'",(day,)))

def clock(m):return f'{m//60:02d}:{m%60:02d}'

def schedule(day):
    tasks=query("SELECT * FROM tasks WHERE day=? ORDER BY CASE priority WHEN '必須' THEN 0 ELSE 1 END,id",(day,))
    start=setting('start','16:00')
    cursor=int(start[:2])*60+int(start[3:])
    bedtime=setting('bedtime','21:30')
    end=int(bedtime[:2])*60+int(bedtime[3:])
    events=query('SELECT * FROM events WHERE day=?',(day,))
    busy=[]
    for e in events:
        if e['start'] and e['end']:
            a=int(e['start'][:2])*60+int(e['start'][3:]);b=int(e['end'][:2])*60+int(e['end'][3:]);busy.append((a,b))
    # 保護時間を設定できる
    for a,b in [('dinner_start','dinner_end')]:
        x=setting(a,'18:30');y=setting(b,'19:30')
        busy.append((int(x[:2])*60+int(x[3:]),int(y[:2])*60+int(y[3:])))
    busy.sort()
    rows=[];used=0;limit=cap(day)
    for t in tasks:
        if t['status']=='スキップ':continue
        if used+t['minutes']>limit:
            rows.append((t,None,None,'上限超過: 明日へ移動を検討'));continue
        remaining=t['minutes'];first=None;last=None
        while remaining>0 and cursor<end:
            for a,b in busy:
                if a<=cursor<b:cursor=b
            next_busy=min([a for a,b in busy if a>cursor]+[end])
            available=max(0,min(50,next_busy-cursor,end-cursor))
            if available==0:
                cursor=next_busy if next_busy>cursor else end;continue
            chunk=min(remaining,available)
            if first is None:first=cursor
            cursor+=chunk;last=cursor;remaining-=chunk
            if remaining>0:cursor+=10
        if remaining>0:rows.append((t,clock(first) if first is not None else None,None,'就寝前に収まりません'))
        else:
            rows.append((t,clock(first),clock(last),'予定済み'))
            used+=t['minutes'];cursor+=10
    return rows

init()
st.title('📚 まなび冒険ノート')
st.caption('今日の勉強を、むりなく一歩ずつ。')
page=st.sidebar.radio('メニュー',['🏠 ホーム・予定','🗓️ 行事カレンダー','📈 成績・過去問','📖 ストーリー図鑑','⚙️ 設定'])

if page=='🏠 ホーム・予定':
    day=st.date_input('予定の日付',date.today()).isoformat()
    target=setting('exam_date','')
    if target:
        try:st.info(f'🎯 入試まであと {(date.fromisoformat(target)-date.today()).days} 日')
        except ValueError:pass
    a,b,c=st.columns(3)
    a.metric('予定の学習時間',f'{planned(day)} 分')
    b.metric('1日の上限',f'{cap(day)} 分')
    done=sum(x['minutes'] for x in query("SELECT minutes FROM tasks WHERE day=? AND status='完了'",(day,)))
    c.metric('完了した時間',f'{done} 分')
    if planned(day)>cap(day):st.warning('🌱 ちょっと詰め込みすぎかも。あと回しの予定は明日へ移そう！')
    with st.expander('➕ 勉強を追加する',expanded=True):
        with st.form('add_task'):
            col1,col2=st.columns(2)
            subject=col1.selectbox('教科',SUBJECTS)
            priority=col2.selectbox('優先度',['必須','あと回しOK'])
            title=st.text_input('勉強内容（教材名も入力できます）',placeholder='予習シリーズ 算数 第3回')
            minutes=st.number_input('目標時間（分）',min_value=10,max_value=300,value=50,step=10)
            if st.form_submit_button('予定を作成',type='primary'):
                if not title.strip():st.error('勉強内容を入力してください。')
                else:
                    execute('INSERT INTO tasks(subject,title,minutes,priority,day,status) VALUES(?,?,?,?,?,?)',(subject,title.strip(),minutes,priority,day,'未着手'))
                    st.rerun()
    st.subheader('⏰ 今日のチェック表')
    rows=schedule(day)
    if not rows:st.info('まだ予定がありません。上のフォームから追加しよう！')
    for task,start,end,note in rows:
        with st.container(border=True):
            l,r=st.columns([4,2])
            l.markdown(f"**{task['subject']}｜{task['title']}**  · {task['minutes']}分 · {task['priority']}")
            l.caption(f"{start or '未配置'} ～ {end or '未配置'}　|　{note}")
            statuses=['未着手','進行中','完了','スキップ']
            new=r.selectbox('進み具合',statuses,index=statuses.index(task['status']),key=f"status_{task['id']}")
            if new!=task['status']:
                execute('UPDATE tasks SET status=? WHERE id=?',(new,task['id']))
                if new=='完了':
                    n=len(query('SELECT id FROM stories'))
                    if n<len(STORIES):execute('INSERT INTO stories(body,unlocked) VALUES(?,?)',(STORIES[n],datetime.now().isoformat(timespec='seconds')))
                    st.toast('✨ よくできたね！ ストーリーが解放されたよ')
                st.rerun()
            if r.button('削除',key=f"del_{task['id']}"):
                execute('DELETE FROM tasks WHERE id=?',(task['id'],));st.rerun()
            if note!='予定済み' and r.button('明日へ移す',key=f"move_{task['id']}"):
                execute('UPDATE tasks SET day=? WHERE id=?',((date.fromisoformat(day)+timedelta(days=1)).isoformat(),task['id']));st.rerun()
    if rows:
        if st.button('未完了の予定をまとめて明日へ'):
            execute("UPDATE tasks SET day=? WHERE day=? AND status IN ('未着手','進行中')",((date.fromisoformat(day)+timedelta(days=1)).isoformat(),day));st.rerun()
    st.subheader('📊 教科別の予定時間')
    df=pd.DataFrame(query("SELECT subject,SUM(minutes) AS minutes FROM tasks WHERE day=? GROUP BY subject",(day,)))
    if not df.empty:st.bar_chart(df.set_index('subject'))
    st.subheader('⏳ 学習タイマー')
    st.caption('簡易タイマー。ページを開いたまま使用してください。')
    if 'timer_start' not in st.session_state:st.session_state.timer_start=None
    x,y=st.columns(2)
    if x.button('スタート'):st.session_state.timer_start=datetime.now()
    if y.button('ストップ'):st.session_state.timer_start=None
    if st.session_state.timer_start:
        st.info(f"経過時間: {int((datetime.now()-st.session_state.timer_start).total_seconds()//60)} 分（更新すると再計算）")

elif page=='🗓️ 行事カレンダー':
    st.subheader('塾・模試・学校行事')
    with st.form('event'):
        d=st.date_input('日付',date.today());title=st.text_input('行事名');kind=st.selectbox('種類',['塾','模試','学校','その他'])
        a,b=st.columns(2);start=a.time_input('開始',time(16));end=b.time_input('終了',time(18))
        if st.form_submit_button('登録'):
            if not title.strip() or end<=start:st.error('行事名と正しい時間を入力してください。')
            else:execute('INSERT INTO events(day,title,kind,start,end) VALUES(?,?,?,?,?)',(d.isoformat(),title,kind,start.strftime('%H:%M'),end.strftime('%H:%M')));st.rerun()
    for e in query('SELECT * FROM events ORDER BY day,start'):
        l,r=st.columns([5,1]);l.write(f"{e['day']}｜{e['start']}～{e['end']}｜{e['kind']}｜{e['title']}")
        if r.button('削除',key=f"e{e['id']}"):execute('DELETE FROM events WHERE id=?',(e['id'],));st.rerun()

elif page=='📈 成績・過去問':
    t1,t2=st.tabs(['模試・テスト','過去問'])
    with t1:
        with st.form('score'):
            d=st.date_input('受験日',date.today());name=st.text_input('テスト名');subject=st.selectbox('教科',SUBJECTS)
            a,b,c=st.columns(3);score=a.number_input('得点',min_value=0.0);maximum=b.number_input('満点',min_value=1.0,value=100.0);dev=c.number_input('偏差値',min_value=0.0,max_value=100.0,value=50.0)
            rank=st.number_input('順位（不明なら0）',min_value=0,step=1)
            if st.form_submit_button('成績を記録'):
                if not name.strip() or score>maximum:st.error('テスト名と点数を確認してください。')
                else:execute('INSERT INTO scores(day,name,subject,score,max_score,deviation,rank) VALUES(?,?,?,?,?,?,?)',(d.isoformat(),name,subject,score,maximum,dev,rank));st.rerun()
        df=pd.DataFrame(query('SELECT day,name,subject,score,max_score,deviation,rank FROM scores ORDER BY day'))
        if not df.empty:
            st.dataframe(df,use_container_width=True,hide_index=True)
            st.line_chart(df.pivot_table(index='day',columns='subject',values='deviation',aggfunc='mean'))
    with t2:
        with st.form('paper'):
            school=st.text_input('志望校');year=st.number_input('過去問の年度',min_value=1980,max_value=2100,value=date.today().year-1)
            subject=st.selectbox('教科',SUBJECTS,key='paper_subject');d=st.date_input('実施日',date.today(),key='paper_day')
            a,b,c=st.columns(3);score=a.number_input('得点',min_value=0.0,key='p_score');maximum=b.number_input('満点',min_value=1.0,value=100.0,key='p_max');passing=c.number_input('合格最低点（不明なら0）',min_value=0.0,key='p_pass')
            if st.form_submit_button('過去問を記録'):
                if not school.strip() or score>maximum:st.error('学校名と点数を確認してください。')
                else:execute('INSERT INTO papers(school,year,subject,score,max_score,passing,day) VALUES(?,?,?,?,?,?,?)',(school,year,subject,score,maximum,passing,d.isoformat()));st.rerun()
        df=pd.DataFrame(query('SELECT school,year,subject,score,max_score,passing,day FROM papers ORDER BY day DESC'))
        if not df.empty:st.dataframe(df,use_container_width=True,hide_index=True)

elif page=='📖 ストーリー図鑑':
    st.subheader('✨ がんばりの物語')
    stories=query('SELECT * FROM stories ORDER BY id')
    if not stories:st.info('勉強を「完了」にすると物語が増えていくよ！')
    for s in stories:st.success(f"第{s['id']}話　{s['body']}")

else:
    st.subheader('⚙️ 生活リズムと学習上限')
    with st.form('settings'):
        weekday=st.number_input('平日の上限（分）',min_value=30,max_value=600,value=int(setting('weekday',120)),step=10)
        weekend=st.number_input('休日の上限（分）',min_value=30,max_value=600,value=int(setting('weekend',300)),step=10)
        cram=st.number_input('塾がある日の上限（分）',min_value=30,max_value=600,value=int(setting('cram',120)),step=10)
        start=st.time_input('学習開始',time.fromisoformat(setting('start','16:00')))
        dinner_start=st.time_input('夕食開始',time.fromisoformat(setting('dinner_start','18:30')))
        dinner_end=st.time_input('夕食終了',time.fromisoformat(setting('dinner_end','19:30')))
        bedtime=st.time_input('就寝時刻',time.fromisoformat(setting('bedtime','21:30')))
        target=st.text_input('入試日（YYYY-MM-DD、空欄可）',value=setting('exam_date',''))
        if st.form_submit_button('設定を保存'):
            try:
                if target:date.fromisoformat(target)
                if dinner_end<=dinner_start or bedtime<=start:raise ValueError()
                values={'weekday':weekday,'weekend':weekend,'cram':cram,'start':start.strftime('%H:%M'),'dinner_start':dinner_start.strftime('%H:%M'),'dinner_end':dinner_end.strftime('%H:%M'),'bedtime':bedtime.strftime('%H:%M'),'exam_date':target}
                for k,v in values.items():execute('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',(k,str(v)))
                st.success('保存しました')
            except ValueError:st.error('時刻または入試日を確認してください。')
    st.caption('🔒 この試作版にはログイン機能がありません。公開デモに個人情報を入力しないでください。')
