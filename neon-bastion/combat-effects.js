'use strict';

const battlePhysics = (() => {
  const {Engine, Bodies, Body, Composite, Sleeping} = Matter;
  const maxFragments = 112;
  const stepMs = 1000 / 60;
  let engine, pieces;

  function reset() {
    engine = Engine.create({gravity:{scale:0}, enableSleeping:true, positionIterations:4});
    pieces = [];
    const obstacles = [...placements.map(([x,y])=>[x,y,22]),[...reactor,43]];
    Composite.add(engine.world, obstacles.map(([x,y,r])=>Bodies.circle(x,y,r,{isStatic:true})));
  }
  function remove(piece) {
    Composite.remove(engine.world,piece.body);
  }
  function burst(x,y,count,force,color) {
    for(let i=0;i<count;i++) {
      const angle=Math.random()*Math.PI*2, speed=force*(.48+Math.random()*.52)/60;
      const size=3+Math.random()*6;
      const body=Bodies.polygon(x+Math.cos(angle)*(6+i),y+Math.sin(angle)*(6+i),3+i%3,size,{
        frictionAir:.038, restitution:.55, friction:.16, density:.002
      });
      Body.setVelocity(body,{x:Math.cos(angle)*speed,y:Math.sin(angle)*speed});
      Body.setAngularVelocity(body,(Math.random()-.5)*.66);
      Composite.add(engine.world,body);
      pieces.push({body,color,size,age:0,lifetime:2.2+Math.random()*2});
    }
    const overflow=pieces.length-maxFragments;
    if(overflow>0) pieces.splice(0,overflow).forEach(remove);
  }
  function impulse(x,y,radius,speed) {
    for(const {body} of pieces) {
      const dx=body.position.x-x,dy=body.position.y-y;
      const length=Math.hypot(dx,dy);
      if(length<1||length>=radius) continue;
      Sleeping.set(body,false);
      const kick=speed*(1-length/radius)/(60*length);
      Body.setVelocity(body,{x:body.velocity.x+dx*kick,y:body.velocity.y+dy*kick});
    }
  }
  function tick(dt) {
    if(!pieces.length) return;
    Engine.update(engine,stepMs);
    pieces=pieces.filter(piece=>{
      piece.age+=dt;
      if(piece.age<piece.lifetime) return true;
      remove(piece);
      return false;
    });
  }
  function draw(alpha) {
    ctx.save();
    for(const {body,color,size,age,lifetime} of pieces) {
      const {position,positionPrev,angle,anglePrev}=body;
      const x=positionPrev.x+(position.x-positionPrev.x)*alpha;
      const y=positionPrev.y+(position.y-positionPrev.y)*alpha;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(anglePrev+(angle-anglePrev)*alpha);
      ctx.globalAlpha=Math.min(1,(lifetime-age)*2);
      poly([[-size+2,3],[4,-1],[size+2,5],[-size+2,3]],'#0009',3);
      ctx.beginPath();ctx.moveTo(-size,0);ctx.lineTo(2,-size*.6);ctx.lineTo(size,size*.45);ctx.closePath();
      ctx.fillStyle='#34404a';ctx.fill();ctx.strokeStyle='#8792a0';ctx.lineWidth=1;ctx.stroke();
      line(-size,0,2,-size*.6,color,1.5);
      ctx.restore();
    }
    ctx.restore();
  }
  return {reset,burst,impulse,tick,draw,hasDebris:()=>pieces.length>0};
})();

function glow(x,y,radius,color,alpha=1) {
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.globalCompositeOperation='lighter';
  const light=ctx.createRadialGradient(x,y,0,x,y,radius);
  light.addColorStop(0,color+'b8');
  light.addColorStop(.27,color+'4a');
  light.addColorStop(1,color+'00');
  circle(x,y,radius,light,true);
  ctx.restore();
}

function arc(x,y,radius,from,to,color,width) {
  ctx.beginPath();ctx.arc(x,y,radius,from,to);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}

function explosion(x,y,color,radius,duration) {
  effect('blast',x,y,color,radius,duration,{seed:Math.random()*50});
}

function drawBlast({x,y,color,radius,age,duration,seed}) {
  const p=age/duration, r=radius*(1-(1-p)**3);
  glow(x,y,radius*1.85,color,(1-p)**2*.8);
  for(let i=0;i<8;i++){
    const angle=i*2.399+seed;
    const drift=r*(.27+.39*(i%4)/4);
    const px=x+Math.cos(angle)*drift,py=y+Math.sin(angle)*drift;
    const cloud=radius*(.17+.27*p)*(.7+(i%3)*.16);
    const smoke=ctx.createRadialGradient(px,py,0,px,py,cloud);
    smoke.addColorStop(0,p<.3?color+'b2':'#4b596282');
    smoke.addColorStop(.55,'#27344179');
    smoke.addColorStop(1,'#121d2c00');
    circle(px,py,cloud,smoke,true);
  }
  circle(x,y,Math.max(1,r),color,false,Math.max(1,5*(1-p)));
}

function missilePoint(fx,p) {
  return [fx.x+(fx.tx-fx.x)*p,fx.y+(fx.ty-fx.y)*p-Math.sin(p*Math.PI)*fx.lift];
}

function drawMissile(fx,p) {
  const [x,y]=missilePoint(fx,p);
  ctx.globalAlpha=1;
  for(let i=9;i>=1;i--){
    const q=Math.max(0,p-i*.032), next=Math.max(0,p-(i-1)*.032);
    const [ax,ay]=missilePoint(fx,q), [bx,by]=missilePoint(fx,next);
    line(ax,ay,bx,by,i<4?'#ffad667a':'#6777845c',3+i*.9);
  }
  const [px,py]=missilePoint(fx,Math.max(0,p-.035));
  glow(x,y,26,'#ff9439',.85);
  line(px,py,x,y,'#ff8039',8);
  line(px,py,x,y,'#ffffe4',3);
}
