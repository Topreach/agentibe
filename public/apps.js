document.querySelectorAll('a[href$=".zip"]').forEach(link=>link.addEventListener('click',()=>{link.dataset.downloadRequested='true';}));
