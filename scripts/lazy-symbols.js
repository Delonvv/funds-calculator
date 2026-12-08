// SVG symbols used by secondary pages should load artwork only when used.
(() => {
  function hydrate(root) {
    const uses=[...(root.matches?.('use[href^="#fund-icon-"]')?[root]:[]),...(root.querySelectorAll?.('use[href^="#fund-icon-"]')||[])];
    for(const use of uses){
      const image=document.getElementById(use.getAttribute('href').slice(1))?.querySelector('image[data-src]');
      if(image){image.setAttribute('href',image.getAttribute('data-src'));image.removeAttribute('data-src');}
    }
  }
  function start(){
    document.querySelectorAll('.product-page.active,.modal-bg.open').forEach(hydrate);
    new MutationObserver(records=>{
      for(const record of records){
        if(record.type==='attributes'){if(record.target.matches('.product-page.active,.modal-bg.open'))hydrate(record.target);continue;}
        for(const node of record.addedNodes)if(node.nodeType===1&&node.closest('.product-page.active,.modal-bg.open'))hydrate(node);
      }
    }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
