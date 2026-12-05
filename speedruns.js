(() => {
    const {node,time,parseTime,video,link,error}=juRun;
    const $=id=>document.getElementById(id), panel=$('speedrun-panel'), questions=$('questions-panel');
    const level=$('run-level'), list=$('run-list'), more=$('run-more'), status=$('run-status'), form=$('run-form');
    const mine=$('run-mine'), mineList=$('run-mine-list'), mineMore=$('run-mine-more');
    const draftKey='ju-speedrun-draft-v1';let levels=[],generation=0,offset=0,loading=false,mineOffset=0,mineGeneration=0,sending=false;
    let draftId=crypto.randomUUID();
    function tab(name,focus=false){const runs=name==='runs';panel.hidden=!runs;questions.hidden=runs;for(const [id,active] of [['tab-runs',runs],['tab-questions',!runs]]){const b=$(id);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;if(active&&focus)b.focus();}}
    $('tab-runs').onclick=()=>tab('runs');$('tab-questions').onclick=()=>tab('questions');
    for(const b of [$('tab-runs'),$('tab-questions')])b.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();tab(e.key==='Home'?'runs':e.key==='End'?'questions':b.id==='tab-runs'?'questions':'runs',true);}});
    function saveDraft(){try{localStorage.setItem(draftKey,JSON.stringify({id:draftId,level:$('run-submit-level').value,name:$('run-name').value,time:$('run-time').value,video:$('run-video').value,version:$('run-version').value}));}catch{}}
    function restoreDraft(){try{const d=JSON.parse(localStorage.getItem(draftKey));if(!d)return;draftId=/^[a-f0-9-]{36}$/i.test(d.id)?d.id:draftId;for(const [id,k] of [['run-name','name'],['run-time','time'],['run-video','video'],['run-version','version']])$(id).value=d[k]||'';if(levels.some(l=>l.id===d.level))$('run-submit-level').value=d.level;}catch{}}
    function option(l){const o=node('option',l.name);o.value=l.id;return o;}
    async function loadLevels(){
        if(sending)return;generation++;loading=false;status.textContent='loading levels...';$('run-open').disabled=true;$('run-refresh').disabled=true;level.disabled=true;more.hidden=true;
        try{levels=await queryResult(backend.from('ju_speedrun_levels').select('id,name').eq('is_active',true).order('sort_order').order('name').limit(1000));const old=level.value,oldForm=$('run-submit-level').value;level.replaceChildren(...levels.map(option));$('run-submit-level').replaceChildren(...levels.map(option));if(levels.some(l=>l.id===old))level.value=old;if(levels.some(l=>l.id===oldForm))$('run-submit-level').value=oldForm;
            if(!levels.length){list.replaceChildren(node('p','no levels open for runs yet. check back soon.','run-empty'));status.textContent='';return;}
            level.disabled=false;$('run-open').disabled=false;await loadBoard(true);
        }catch(e){status.textContent='could not load levels. try refresh.';console.error(e);}finally{$('run-refresh').disabled=false;}
    }
    async function loadBoard(reset){
        if(reset){generation++;offset=0;list.replaceChildren();}else if(loading)return;
        const g=generation,selected=level.value;if(!selected)return;loading=true;more.disabled=true;more.hidden=true;status.textContent='loading runs...';
        try{const rows=await queryResult(backend.rpc('ju_speedrun_board',{p_level:selected,p_offset:offset}));if(g!==generation)return;
            if(!rows.length&&!offset)list.append(node('p','no verified runs yet. you could be first.','run-empty'));
            for(const r of rows){const row=node('div',null,'run-row');row.append(node('span','#'+r.rank,'run-rank'));const who=node('div',null,'run-player');who.append(node('strong',r.player_name));if(r.game_version)who.append(node('small','v '+r.game_version));row.append(who,node('strong',time(r.time_ms),'run-time'),link(r.video_url,'video ↗'));list.append(row);}
            offset+=rows.length;more.hidden=rows.length<50;status.textContent=offset?`${offset} verified run${offset===1?'':'s'} loaded`:' ';
        }catch(e){if(g===generation){status.textContent='could not load runs. try refresh.';console.error(e);}}
        finally{if(g===generation){loading=false;more.disabled=false;}}
    }
    level.onchange=()=>loadBoard(true);more.onclick=()=>loadBoard(false);$('run-refresh').onclick=()=>loadLevels();
    $('run-open').onclick=()=>{if(sending)return;form.hidden=false;$('run-submit-status').textContent='';restoreDraft();if(!$('run-submit-level').value)$('run-submit-level').value=level.value;else if(!localStorageSafe())$('run-submit-level').value=level.value;$('run-name').focus();};
    function localStorageSafe(){try{return !!localStorage.getItem(draftKey);}catch{return false;}}
    $('run-cancel').onclick=()=>{saveDraft();form.hidden=true;$('run-open').focus();};
    $('run-discard').onclick=()=>{if(sending||!confirm('Discard this unfinished run?'))return;try{localStorage.removeItem(draftKey);}catch{}draftId=crypto.randomUUID();form.reset();$('run-submit-level').value=level.value;$('run-submit-status').textContent='draft cleared.';};
    form.addEventListener('input',saveDraft);form.addEventListener('change',saveDraft);
    form.onsubmit=async e=>{e.preventDefault();if(sending||!form.reportValidity())return;const message=$('run-submit-status'),submit=$('run-send');
        let values;try{values={p_level:$('run-submit-level').value,p_name:$('run-name').value.trim(),p_time_ms:parseTime($('run-time').value),p_video:video($('run-video').value),p_version:$('run-version').value.trim(),p_id:draftId};if(!values.p_name)throw new Error('Enter your player name.');}catch(e){message.textContent=error(e);return;}
        sending=true;submit.disabled=true;$('run-cancel').disabled=true;$('run-discard').disabled=true;$('run-refresh').disabled=true;message.textContent='submitting...';saveDraft();
        // Keep inputs locked during auth and the request; preserve them on any failure.
        const inputs=[...form.querySelectorAll('input,select')];inputs.forEach(i=>i.disabled=true);
        try{await getPlayer();const id=await queryResult(backend.rpc('ju_speedrun_submit',values));if(id!==draftId)throw new Error('Could not confirm the submission. Retry with the same details.');try{localStorage.removeItem(draftKey);}catch{}draftId=crypto.randomUUID();form.reset();form.hidden=true;status.textContent='run submitted! it will appear after review.';mine.hidden=false;await loadMine(true);}
        catch(e){message.textContent=error(e);console.error(e);}
        finally{sending=false;submit.disabled=false;$('run-cancel').disabled=false;$('run-discard').disabled=false;$('run-refresh').disabled=false;inputs.forEach(i=>i.disabled=false);}
    };
    async function loadMine(reset){if(reset){mineGeneration++;mineOffset=0;mineList.replaceChildren();}const g=mineGeneration;mineMore.disabled=true;mineMore.hidden=true;const note=$('run-mine-status');note.textContent='loading...';try{if(!await existingPlayer()){note.textContent='No submissions from this browser yet.';return;}const rows=await queryResult(backend.rpc('ju_speedrun_mine',{p_offset:mineOffset}));if(g!==mineGeneration)return;for(const r of rows){const c=node('div',null,'run-own');c.append(node('strong',r.level_name+' · '+time(r.verified_ms??r.submitted_ms)),node('span',r.status,'run-state '+r.status),node('p',r.player_name),link(r.video_url));if(r.review_note)c.append(node('p',r.review_note,'run-note'));mineList.append(c);}mineOffset+=rows.length;mineMore.hidden=rows.length<50;note.textContent=mineOffset?'Only you and the developer can see your review notes.':'No submissions from this browser yet.';}catch(e){if(g===mineGeneration)note.textContent=error(e);}finally{if(g===mineGeneration)mineMore.disabled=false;}}
    $('run-my').onclick=()=>{mine.hidden=!mine.hidden;if(!mine.hidden)loadMine(true);};mineMore.onclick=()=>loadMine(false);
    loadLevels();
})();
