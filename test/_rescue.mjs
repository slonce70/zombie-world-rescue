// Для коротких перевірок наступних етапів переносимо героя між місцями,
// а взаємодії проходимо штатними подіями. district-walk перевіряє весь шлях.
export function installRescueDriver(){
  window.testRescue=(move,tick)=>{
    const g=window.__game,l=g.level,d=l.missions.delegate;
    const r=d.get('rescue'),a=r.entrance,door=l.world.barnDoorCollider;
    const at=(p,press=false)=>{
      move(p);
      tick(false);
      if(press)tick(true);
      tick(false);
    };
    function wait(n){for(let i=0;i<n;++i)tick(false)}
    if(!a)at({x:door.x,z:door.z-2.37},true);
    else if(a.id==='DEU'){
      at(a.target,true);
      at(a.target);
    }else if(a.id==='FRA'){
      at(a.target);
      for(let j=0;j<2;j++){
        l.player.onGround=true;
        g.input.justPressed.add('Space');g.input.keys.add('Space');
        for(let i=0;i<34;i++){
          l.player.update(.05,g.input,true);
          g.input.keys.delete('Space');tick(false);
        }
      }
    }else if(a.id==='ITA')at(a.points[a.order],true);
    else if(a.id==='JPN'){at(a.target);wait(51)}
    else if(a.id==='CHN'){
      at(a.points[0],true);
      at(a.points[1]);wait(20);
    }else if(a.id==='SWE'){
      at(a.points[0]);at(a.points[1]);wait(37);
    }else if(a.id==='PRT'){
      for(const q of a.points)at(q);
    }
    wait(48);
    if(!r.opened||r.state!=='done')throw Error('Порятунок '+l.countryId+' '+JSON.stringify(a?.pack()));
  };
}
