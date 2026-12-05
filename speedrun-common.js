/* Shared by the public leaderboard and the private moderation dashboard. */
const juRun = (() => {
    function node(tag,text,cls) {const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
    function time(ms) {
        if(ms==null)return '—';
        const n=Number(ms),h=Math.floor(n/3600000),m=Math.floor(n/60000)%60,s=Math.floor(n/1000)%60;
        return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s).padStart(2,'0')+'.'+String(n%1000).padStart(3,'0');
    }
    function parseTime(value) {
        const match=String(value).trim().match(/^(?:(\d{1,2}):)?(\d{1,4}):([0-5]\d)(?:\.(\d{1,3}))?$/);
        if(!match)throw new Error('Use minutes:seconds.milliseconds, e.g. 1:23.456.');
        const [,h,m,s,f='']=match;
        if(h!==undefined&&Number(m)>59)throw new Error('Minutes must be below 60 when hours are included.');
        const ms=(Number(h||0)*3600+Number(m)*60+Number(s))*1000+Number(f.padEnd(3,'0'));
        if(ms<1||ms>86400000)throw new Error('Enter a time between 0.001 seconds and 24 hours.');
        return ms;
    }
    function video(value) {
        let u;try{u=new URL(String(value).trim());}catch{throw new Error('Paste a full HTTPS video link.');}
        if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('Use a normal HTTPS video link.');
        const host=u.hostname.toLowerCase(),path=u.pathname.replace(/\/$/,'');let id;
        if(host==='youtu.be')id=path.match(/^\/([\w-]{11})$/)?.[1];
        else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(host))id=path==='/watch'?u.searchParams.get('v'):path.match(/^\/(?:shorts|live|embed)\/([\w-]{11})$/)?.[1];
        if(/^[A-Za-z0-9_-]{11}$/.test(id||''))return 'https://www.youtube.com/watch?v='+id;
        if(host==='clips.twitch.tv')id=path.match(/^\/([A-Za-z0-9_-]{1,100})$/)?.[1];
        else if(['twitch.tv','www.twitch.tv','m.twitch.tv'].includes(host)){
            const vod=path.match(/^\/videos\/([0-9]{1,20})$/)?.[1];if(vod)return 'https://www.twitch.tv/videos/'+vod;
            id=path.match(/^\/[A-Za-z0-9_]+\/clip\/([A-Za-z0-9_-]{1,100})$/)?.[1];
        }else id=null;
        if(id)return 'https://clips.twitch.tv/'+id;
        if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(host)){
            id=path.match(/^\/(?:video\/)?([0-9]{1,20})$/)?.[1];if(id&&!u.searchParams.has('h'))return 'https://vimeo.com/'+id;
        }
        throw new Error('Use a YouTube video, Twitch clip/VOD or public Vimeo video.');
    }
    function link(url,label='watch video ↗') {
        const a=node('a',label,'run-video');try{a.href=video(url);a.target='_blank';a.rel='noopener noreferrer';}catch{a.removeAttribute('href');a.textContent='invalid video link';}return a;
    }
    function error(e){return ({DUPLICATE_RUN:'This video already has a pending or approved run for this level.',RUN_RATE_HOUR:'Too many runs this hour. Try again later.',RUN_RATE_DAY:'Daily submission limit reached. Try again tomorrow.',RUN_PENDING_LIMIT:'You have 10 runs awaiting review. Wait for the developer to review them.',LEVEL_UNAVAILABLE:'This level is no longer accepting runs. Refresh the level list.',INVALID_RUN:'Check the name, time, video and version.',SUBMISSION_ID_CONFLICT:'This draft ID was already used. Reopen the form and try again.',REVIEW_CHANGED:'Someone already reviewed this run. Refresh before changing it.',ADMIN_REQUIRED:'Admin access required.'})[e.message]||e.message||'Something broke. Try again.';}
    return {node,time,parseTime,video,link,error};
})();
