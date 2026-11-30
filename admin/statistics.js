// Private admin view. Existing download worker is the source of the all-time total.
window.juStatisticsView = async function(root, ui) {
    const {node,card,button,actions,msg,mutate}=ui;
    const n = v => v == null ? '—' : Number(v).toLocaleString();
    const traffic=['home_views','devlog_views','privacy_views','download_clicks'];
    const historyMetrics=[['votes','Votes'],['answers','Answers'],['recordings','Recordings'],['comments','Comments'],['questions','New questions'],['published_posts','Posts published'],['page_views','Page views'],['devlog_views','Devlog views'],['download_clicks','Download clicks'],['reported_downloads','Reported downloads']];
    const source='https://ju-ninja-downloads.tolsen056.workers.dev/stats';
    async function worker() {
        try {
            const r=await fetch(source,{cache:'no-store',signal:AbortSignal.timeout(8000)});
            if(!r.ok)throw new Error('HTTP '+r.status);
            const data=await r.json();
            if(!Number.isSafeInteger(data.downloads)||data.downloads<0)throw new Error('Invalid total');
            return data.downloads;
        } catch(e) {console.warn('Download total unavailable:',e);return null;}
    }
    const [data,downloads]=await Promise.all([queryResult(backend.rpc('ju_statistics',{p_days:30})),worker()]);
    const t=data.totals, today=data.history.find(row=>row.day===data.day);
    const dateFormat = new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'});
    function dayValue(row,key) {
        if(key==='reported_downloads')return row.reported_downloads;
        if(key==='page_views') {
            if(row.day<data.installed_day)return null;
            return ['home_views','devlog_views','privacy_views'].reduce((sum,k)=>sum+Number(row.metrics[k]||0),0);
        }
        if(traffic.includes(key)&&row.day<data.installed_day)return null;
        return Number(row.metrics[key]||0);
    }
    function grid(parent,items) {
        const g=node('div',null,'admin-metrics');
        for(const [label,value,detail] of items){const m=node('div',null,'admin-metric');m.append(node('strong',n(value)),node('span',label));if(detail)m.append(node('div',detail,'admin-meta'));g.append(m);}
        parent.append(g);
    }
    const summary=card(root,'today · '+data.day);
    summary.append(node('p','Chicago time · Next reset: '+dateFormat.format(new Date(data.next_reset))+' CT','admin-meta'));
    grid(summary,[['Downloads (reported)',today.reported_downloads,'Manual count, not download clicks'],['Download clicks',dayValue(today,'download_clicks'),'Estimated browser events'],['Page views',dayValue(today,'page_views'),'Not unique visitors'],['Home views',dayValue(today,'home_views')],['Devlog views',dayValue(today,'devlog_views')],['Privacy views',dayValue(today,'privacy_views')],['Votes',dayValue(today,'votes')],['Written answers',dayValue(today,'answers')],['Voice recordings',dayValue(today,'recordings')],['Devlog comments',dayValue(today,'comments')],['Questions created',dayValue(today,'questions')],['Devlogs published',dayValue(today,'published_posts')]]);
    const total=card(root,'all-time totals');
    grid(total,[['Downloads',downloads,'Cloudflare download counter'],['Votes',t.votes],['Written answers',t.answers],['Voice recordings',t.recordings],['Devlog comments',t.comments],['Community contributions',Number(t.votes)+Number(t.answers)+Number(t.recordings)+Number(t.comments)],['Questions',t.questions],['Active questions',t.active_questions],['Poll options',t.poll_options],['Published devlogs',t.published_posts],['Draft devlogs',t.draft_posts],['Page views',Number(t.home_views)+Number(t.devlog_views)+Number(t.privacy_views),'Since statistics install'],['Home views',t.home_views],['Devlog views',t.devlog_views],['Privacy views',t.privacy_views],['Download clicks',t.download_clicks,'Since statistics install']]);
    const mod=card(root,'moderation');
    grid(mod,[['Pending public answers',t.pending_answers],['Approved public answers',t.approved_answers],['Private answers',t.private_answers],['Pending recordings',t.pending_recordings],['Approved recordings',t.approved_recordings],['Rejected recordings',t.rejected_recordings],['Pending comments',t.pending_comments],['Approved comments',t.approved_comments],['Hidden comments',t.hidden_comments]]);
    const hist=card(root,'daily history');
    const select=node('select');select.setAttribute('aria-label','Chart metric');
    for(const [key,name] of historyMetrics){const o=node('option',name);o.value=key;select.append(o);}select.value=window.juStatsChartMetric||'reported_downloads';
    const chart=node('div',null,'statistics-chart');hist.append(select,chart);
    function draw(){chart.replaceChildren();const rows=data.history.slice(-14);const max=Math.max(1,...rows.map(r=>dayValue(r,select.value)||0));for(const r of rows){const v=dayValue(r,select.value), line=node('div',null,'statistics-line'),bar=node('div',null,'poll-bar'),fill=node('div',null,'poll-fill');fill.style.width=(v===null?0:100*v/max)+'%';bar.append(fill);line.append(node('span',r.day.slice(5)),bar,node('strong',n(v)));chart.append(line);}}
    select.onchange=()=>{window.juStatsChartMetric=select.value;draw();};draw();
    const scroll=node('div',null,'statistics-scroll'), table=node('table',null,'statistics-table'), head=node('thead'), body=node('tbody'), hr=node('tr');
    for(const title of ['Chicago date',...historyMetrics.map(m=>m[1])]){const th=node('th',title);th.scope='col';hr.append(th);}head.append(hr);
    for(const row of [...data.history].reverse()) {const tr=node('tr');tr.append(node('td',row.day));for(const [key] of historyMetrics)tr.append(node('td',n(dayValue(row,key))));body.append(tr);}table.append(head,body);scroll.append(table);hist.append(scroll);
    const manual=card(root,'record daily downloads');
    manual.append(node('p','The original download worker only exposes a lifetime counter in the supplied website code. Until daily server-side download tracking is added, enter the actual daily count here. This replaces the value for the selected day; it never adds to the Cloudflare lifetime counter.','admin-meta'));
    const form=node('form'), day=node('input'), amount=node('input'), dayLabel=node('label','Chicago date'), amountLabel=node('label','Downloads');day.type='date';day.max=data.day;day.value=data.day;day.required=true;amount.type='number';amount.inputMode='numeric';amount.min='0';amount.max='1000000000';amount.step='1';amount.required=true;amount.value=today.reported_downloads??'';dayLabel.append(day);amountLabel.append(amount);const b=node('button','save daily count','primary');b.type='submit';form.append(dayLabel,amountLabel,b);manual.append(form);
    form.addEventListener('input',()=>{form.dataset.dirty='true';});
    day.onchange=()=>{form.dataset.dirty='true';const row=data.history.find(x=>x.day===day.value);amount.value=row?.reported_downloads??'';};
    form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity())return;const v=Number(amount.value);if(!Number.isSafeInteger(v)||v<0||v>1000000000){msg('Enter a valid download count.');return;}mutate(()=>queryResult(backend.rpc('ju_set_reported_downloads',{p_day:day.value,p_amount:v})),b);};
    root.append(node('p','Traffic tracking began '+dateFormat.format(new Date(data.installed_at))+' CT (installation day may be partial). — means unavailable or not recorded. Browser traffic counts may miss blocked requests or include bots; clicks do not prove downloads. Submissions and publications are counted from existing database rows; deleting content or unpublishing posts can change historical totals.','admin-meta'));
};
