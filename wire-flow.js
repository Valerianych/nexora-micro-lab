const svgNode=name=>document.createElementNS('http://www.w3.org/2000/svg',name);

// Reuse the exact visible wire geometry. The browser moves each arrow along
// its curve without a JS animation loop or a layout read on every frame.
export function wireFlow(path,direction=1){
  const group=svgNode('g');
  group.setAttribute('class','wire-flow');
  group.setAttribute('aria-hidden','true');
  group.dataset.direction=direction===1?'forward':'reverse';
  const d=path.getAttribute('d');
  const length=path.getTotalLength();
  if(!d||length<1)return group;
  const rail=svgNode('path');
  rail.setAttribute('class','flow-rail');
  rail.setAttribute('d',d);
  group.append(rail);
  const count=Math.max(1,Math.round(length/52));
  group.style.setProperty('--route','path("'+d+'")');
  group.style.setProperty('--speed',length/105+'s');
  for(let i=0;i<count;i++){
    const spark=svgNode('g');
    spark.setAttribute('class','flow-arrow');
    spark.style.animationDelay=-length/105*(i+.5)/count+'s';
    const tail=svgNode('path');
    tail.setAttribute('class','flow-tail');
    tail.setAttribute('d','M-12 0H-1');
    const tip=svgNode('path');
    tip.setAttribute('class','flow-tip');
    tip.setAttribute('d','M-4.8 -4.7 Q-5.3 -5.8 -3.8 -5.1 L6.3 -.8 Q7.7 0 6.3 .8 L-3.8 5.1 Q-5.3 5.8 -4.8 4.7 L-2.7 0Z');
    spark.append(tail,tip);
    group.append(spark);
  }
  return group;
}
