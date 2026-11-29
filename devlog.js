(() => {
    const {node,date,postCard}=logUI;
    const latest=document.getElementById('latest-title'), list=document.getElementById('devlog-list');
    const pageSize=8;
    let offset=0;
    function published() {return backend.from('devlog_posts').select('*').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('post_date',{ascending:false}).order('created_at',{ascending:false}).order('id');}
    async function comments(post, article) {
        const section=node('section',null,'log-comments'), toggle=node('button','show comments','log-button'), wrap=node('div');wrap.hidden=true;
        section.append(toggle,wrap);article.append(section);
        let loaded=false, commentOffset=0;
        const feed=node('div'), status=node('p','','form-message'), more=node('button','more comments','log-button');more.hidden=true;
        wrap.append(node('h3','comments'),feed,more,status);
        async function load() {
            more.disabled=true;
            try {
                const rows=await queryResult(backend.rpc('ju_public_comments',{p_post:post.id,p_offset:commentOffset}));
                if(!commentOffset&&!rows.length)feed.append(node('p','nothing here yet.','tiny-note'));
                for(const row of rows) {
                    const item=node('article',null,'log-comment');
                    item.append(node('strong',row.display_name||'some random person'),node('p',new Date(row.created_at).toLocaleDateString(),'log-meta'),node('p',row.body,'log-body'));
                    if(row.developer_reply) {const reply=node('div',null,'dev-reply');reply.append(node('strong','developer · dev'),node('p',row.developer_reply,'log-body'));item.append(reply);}
                    feed.append(item);
                }
                commentOffset+=rows.length;more.hidden=rows.length<50;loaded=true;status.textContent='';
            } catch(e) {status.textContent='could not load comments. try again.';more.hidden=false;} finally {more.disabled=false;}
        }
        toggle.onclick=async()=>{wrap.hidden=!wrap.hidden;toggle.textContent=wrap.hidden?'show comments':'hide comments';if(!wrap.hidden&&!loaded){toggle.disabled=true;await load();toggle.disabled=false;}};
        more.onclick=load;
        if(!post.comments_enabled) {wrap.append(node('p','comments are closed.','tiny-note'));return;}
        const form=node('form',null,'log-comment-form'), name=node('input'), text=node('textarea'), submit=node('button','post comment','log-button'), msg=node('p','','form-message');
        name.placeholder='your name (optional)';name.maxLength=40;name.setAttribute('aria-label','display name');text.placeholder='say something...';text.maxLength=1000;text.rows=4;text.required=true;text.setAttribute('aria-label','comment');submit.type='submit';msg.setAttribute('role','status');
        const note=node('p','comments are reviewed before appearing. please don’t include personal info.','tiny-note');
        const privacy=node('a',' privacy & terms');privacy.href='privacy.html';note.append(privacy);
        form.append(name,text,submit,note,msg);wrap.append(form);
        form.onsubmit=async e=>{
            e.preventDefault();if(submit.disabled||!text.value.trim())return;submit.disabled=true;
            try {await getPlayer();await queryResult(backend.rpc('ju_submit_comment',{p_post:post.id,p_name:name.value.trim(),p_body:text.value.trim()}));text.value='';msg.textContent='sent. it’ll show up after review.';}
            catch(err){console.error(err);msg.textContent=err.message==='COMMENT_RATE_LIMIT'?'slow down a little. try again later.':err.message==='COMMENTS_CLOSED'?'comments are closed.':err.code==='human_check'?err.message:'could not send that. try again.';}
            finally{submit.disabled=false;}
        };
    }
    async function main() {
        if(latest) {
            try {
                const [p]=await queryResult(published().limit(1));latest.textContent=p?p.title:'nothing yet';document.getElementById('latest-date').textContent=p?date(p):'';const text=p?p.body.trim().replace(/\s+/g,' '):'check back later.';document.getElementById('latest-summary').textContent=text.length>180?text.slice(0,180)+'…':text;
            } catch(e){latest.textContent='devlog unavailable for now.';console.error(e);}return;
        }
        if(!list)return;
        const more=node('button','more devlogs','log-button'), status=node('p','','form-message');list.after(more,status);more.hidden=true;
        async function load() {
            more.disabled=true;status.textContent='loading...';
            try {
                const rows=await queryResult(published().range(offset,offset+pageSize-1));
                if(!offset&&!rows.length)list.append(node('p','nothing yet.'));
                for(const p of rows){const card=await postCard(p);list.append(card);await comments(p,card);}
                offset+=rows.length;more.hidden=rows.length<pageSize;status.textContent='';
            } catch(e){console.error(e);status.textContent='could not load devlogs. try again.';more.hidden=false;}finally{more.disabled=false;}
        }
        more.onclick=load;await load();
    }
    main();
})();
