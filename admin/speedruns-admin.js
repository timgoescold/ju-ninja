/* Admin-only speedrun management. Every mutation is also checked by Supabase. */
const juSpeedrunAdmin = (()=>{
    const {node,time,parseTime,link,error}=juRun;
    const filters={status:'pending',level:'',page:0};
    const size=25;
    function select(options,value){const e=node('select');for(const [v,t] of options){const o=node('option',t);o.value=v;e.append(o);}e.value=value;return e;}
    function field(form,label,value,type='text',max){const l=node('label',label),e=node('input');e.type=type;e.value=value??'';if(max)e.maxLength=max;l.append(e);form.append(l);return e;}
    function noteField(form,value){const l=node('label','Review note (visible only to this submitter and admins)'),e=node('textarea');e.rows=2;e.maxLength=500;e.value=value||'';l.append(e);form.append(l);return e;}
    async function levels(){return queryResult(backend.from('ju_speedrun_levels').select('*').order('sort_order').order('name').limit(1000));}
    async function stats(root,{card}){
        const c=card(root,'speedruns');
        try{const s=await queryResult(backend.rpc('ju_speedrun_stats'));const grid=node('div',null,'admin-metrics');for(const [label,k] of [['Submitted today (Chicago)','today'],['Approved today (Chicago)','approved_today'],['All submissions','total'],['Awaiting review','pending'],['Approved','approved'],['Rejected','rejected']]){const m=node('div',null,'admin-metric');m.append(node('strong',Number(s[k]).toLocaleString()),node('span',label));grid.append(m);}c.append(grid,node('p','Approval counts reflect current status and latest review date.','admin-meta'));}catch(e){c.append(node('p','Speedrun statistics unavailable: '+error(e),'admin-meta'));}
    }
    async function view(root,ui){
        const {card,button,actions,mutate,render,msg}=ui, all=await levels();
        const queue=card(root,'review runs');actions(queue,button('manage levels ↓',()=>management.scrollIntoView({block:'start'})));queue.append(node('p','Watch the full video, confirm the level, version and timing, and only approve legitimate runs. Correct the time if needed.','admin-meta'));
        const bar=node('div',null,'filters'), state=select([['pending','Pending'],['approved','Approved'],['rejected','Rejected'],['','All statuses']],filters.status), lev=select([['','All levels'],...all.map(l=>[l.id,l.name+(l.is_active?'':' (retired)')])],filters.level);state.setAttribute('aria-label','Filter run status');lev.setAttribute('aria-label','Filter run level');bar.append(state,lev);queue.append(bar);
        state.onchange=()=>{filters.status=state.value;filters.page=0;render();};lev.onchange=()=>{filters.level=lev.value;filters.page=0;render();};
        let q=backend.from('ju_speedruns').select('id,level_id,player_name,submitted_ms,verified_ms,video_url,game_version,status,review_note,created_at,revision',{count:'exact'}).order('created_at',{ascending:filters.status==='pending'}).order('id');
        if(filters.status)q=q.eq('status',filters.status);if(filters.level)q=q.eq('level_id',filters.level);
        const r=await q.range(filters.page*size,(filters.page+1)*size-1);if(r.error)throw r.error;
        const last=Math.max(0,Math.ceil(r.count/size)-1);if(filters.page>last){filters.page=last;render();return;}
        queue.append(node('p',`${r.count} matching runs · page ${filters.page+1}/${last+1}`,'admin-meta'));
        if(!r.data.length)queue.append(node('p','nothing to review here.','admin-meta'));
        for(const run of r.data){
            const c=card(queue,run.player_name+' · '+time(run.submitted_ms));const l=all.find(x=>x.id===run.level_id);
            c.append(node('p',`${l?.name||'Unknown level'}${l&&!l.is_active?' (retired)':''} · ${run.status} · ${new Date(run.created_at).toLocaleString()}\nGame version: ${run.game_version||'not supplied'}${run.verified_ms!=null?' · Verified: '+time(run.verified_ms):''}`,'admin-meta'),link(run.video_url,'watch submitted video ↗'));
            const form=node('form');c.append(form);const verified=field(form,'Verified time (m:ss.mmm)',time(run.verified_ms??run.submitted_ms));verified.maxLength=20;const note=noteField(form,run.review_note);form.onsubmit=e=>e.preventDefault();
            function review(status,b){let ms=null;try{if(status==='approved')ms=parseTime(verified.value);}catch(e){msg(error(e));return;}if(status==='approved'&&!confirm('Confirm you watched the video and verified the run at '+time(ms)+'. Publish this run?'))return;if(status==='rejected'&&!confirm('Reject this run? It will not appear on the leaderboard.'))return;mutate(()=>queryResult(backend.rpc('ju_speedrun_review',{p_id:run.id,p_revision:run.revision,p_status:status,p_verified_ms:ms,p_note:note.value.trim()})),b);}
            actions(form,button(run.status==='approved'?'save verified time':'approve',e=>review('approved',e.currentTarget),'primary'),...(run.status==='rejected'?[]:[button('reject',e=>review('rejected',e.currentTarget),'danger')]),...(run.status==='pending'?[]:[button('return to pending',e=>review('pending',e.currentTarget))]));
        }
        const prev=button('← previous',()=>{filters.page--;render();}),next=button('next →',()=>{filters.page++;render();});prev.disabled=filters.page===0;next.disabled=filters.page>=last;actions(queue,prev,next);
        const management=card(root,'manage levels');management.append(node('p','Add the exact level names players see in the game. Retiring a level hides its board and stops new submissions; all runs are preserved. For major timing/layout changes, create a separate level name (e.g. Level 2 · v0.2).','admin-meta'));
        function levelForm(parent,l){const f=node('form');parent.append(f);const name=field(f,'Level name',l?.name||'','text',100);name.required=true;const order=field(f,'Display order',l?.sort_order??((all.length+1)*10),'number');order.min='0';order.max='100000';order.step='1';order.required=true;const b=node('button',l?'save level':'add level','primary');b.type='submit';f.append(b);f.onsubmit=e=>{e.preventDefault();if(!f.reportValidity()||!name.value.trim())return;const values={name:name.value.trim(),sort_order:Number(order.value)};mutate(async()=>{const q=l?backend.from('ju_speedrun_levels').update(values).eq('id',l.id):backend.from('ju_speedrun_levels').insert({...values,is_active:true});const result=await queryResult(q.select('id').single());if(!result?.id)throw new Error('Level was not saved.');},b);};}
        levelForm(management,null);
        for(const l of all){const c=card(management,l.name+(l.is_active?'':' · retired'));levelForm(c,l);actions(c,button(l.is_active?'retire level':'reopen level',e=>{if(l.is_active&&!confirm('Hide this level from the public leaderboard? Runs will be preserved.'))return;mutate(async()=>{await queryResult(backend.from('ju_speedrun_levels').update({is_active:!l.is_active}).eq('id',l.id).select('id').single());},e.currentTarget);},l.is_active?'danger':''));}
    }
    return {view,stats};
})();
