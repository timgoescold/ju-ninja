(() => {
    // Only aggregate counters. Respect browser privacy preferences. No visitor IDs.
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
    const page = location.pathname.split('/').pop();
    const metric = page === 'devlog.html' ? 'devlog_views' : page === 'privacy.html' ? 'privacy_views' : 'home_views';
    const endpoint = 'https://spxfogsrrkfqftfcjmjh.supabase.co/rest/v1/rpc/ju_record_traffic';
    const key = 'sb_publishable_8vj5j2V926RMmo7PMBAX6Q_oTWhGKny';
    function record(name) {
        // Never delay or prevent a download or navigation for telemetry.
        fetch(endpoint, {method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_metric:name}),keepalive:true,credentials:'omit'}).catch(()=>{});
    }
    record(metric);
    let lastClick = -Infinity;
    function click(e) {
        if(!e.isTrusted || !e.target.closest?.('a.download-button')) return;
        if(e.type==='auxclick' && e.button!==1) return;
        const t = performance.now();
        if(t-lastClick<3000) return;
        lastClick=t;
        record('download_clicks');
    }
    document.addEventListener('click',click);
    document.addEventListener('auxclick',click);
})();
