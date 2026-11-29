// Shared public/admin renderer. Never insert user content as HTML.
const logUI = (() => {
    function node(tag, text, className) {
        const n = document.createElement(tag);
        if (text != null) n.textContent = text;
        if (className) n.className = className;
        return n;
    }
    function date(post) {
        return new Date(post.post_date+'T00:00:00').toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'}) + (post.version?' · '+post.version:'');
    }
    function inline(parent, text) {
        // Limited Markdown: bold, italics, inline code. Everything else is text.
        const re = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
        let i=0;
        for(const m of text.matchAll(re)) {
            parent.append(document.createTextNode(text.slice(i,m.index)));
            const v=m[0], bold=v.startsWith('**');
            parent.append(node(bold?'strong':v.startsWith('*')?'em':'code',v.slice(bold?2:1,bold?-2:-1)));
            i=m.index+v.length;
        }
        parent.append(document.createTextNode(text.slice(i)));
    }
    function body(parent,text) {
        for(const block of text.trim().split(/\n\s*\n/)) {
            if(!block) continue;
            const lines=block.split('\n');
            if(lines.every(l=>/^[-*] /.test(l))) {
                const ul=node('ul',null,'log-body');
                lines.forEach(l=>{const li=node('li');inline(li,l.slice(2));ul.append(li);});parent.append(ul);
            } else if(/^#{1,3} /.test(block)&&lines.length===1) {
                const h=node('h3');inline(h,block.replace(/^#{1,3} /,''));parent.append(h);
            } else {const p=node('p',null,'log-body');inline(p,block);parent.append(p);}
        }
    }
    async function postCard(post) {
        const article=node('article',null,'log-post');
        article.append(node('p',date(post),'log-meta'),node('h2',post.title));
        body(article,post.body||'');
        for(const path of post.image_paths||[]) {
            const img=node('img');img.alt='Screenshot for '+post.title;img.loading='lazy';
            const {data,error}=await backend.storage.from('devlog-images').createSignedUrl(path,3600);
            if(error) article.append(node('p','image unavailable.','tiny-note'));
            else {img.src=data.signedUrl;article.append(img);}
        }
        if(/^[A-Za-z0-9_-]{11}$/.test(post.youtube_id||'')) {
            const frame=node('iframe');frame.className='log-video';frame.src='https://www.youtube-nocookie.com/embed/'+post.youtube_id;frame.title='Gameplay video';frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;article.append(frame);
        }
        return article;
    }
    return {node,date,body,postCard};
})();
