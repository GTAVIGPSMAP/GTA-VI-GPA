/* GTA VI GPS — cinematic chase camera for Three.js r160+
 * Units: metres, seconds, km/h. The caller supplies the vehicle pose and motion.
 */
(function(global){
 'use strict';
 class ChaseCamera3D {
  constructor(camera, options={}){
   this.camera=camera;
   this.cfg={rear:options.rear??4.0,height:options.height??1.38,lookAhead:options.lookAhead??17,
    spring:options.spring??5.8,damping:options.damping??4.8,yawDamping:options.yawDamping??5.5,
    pitchDamping:options.pitchDamping??4.2,rollDamping:options.rollDamping??4.8,
    fovIdle:options.fovIdle??52,fovFast:options.fovFast??67,speedForFast:options.speedForFast??115,
    accelLag:options.accelLag??.018,shake:options.shake??.018,collisionRadius:options.collisionRadius??.42};
   this.position=new global.THREE.Vector3();
   this.velocity=new global.THREE.Vector3();
   this.look=new global.THREE.Vector3();
   this.lookVelocity=new global.THREE.Vector3();
   this.yaw=0;this.yawVelocity=0;this.pitch=0;this.pitchVelocity=0;this.roll=0;this.rollVelocity=0;
   this.initialized=false;this.clock=0;this.raycaster=new global.THREE.Raycaster();
   this.obstacles=[];this.lastFov=this.cfg.fovIdle;
  }
  setObstacles(objects){this.obstacles=objects||[]}
  _spring(current,velocity,target,stiffness,damping,dt){
   const acceleration=(target-current)*stiffness*stiffness-2*damping*stiffness*velocity;
   velocity+=acceleration*dt;current+=velocity*dt;return [current,velocity];
  }
  _smoothVec(current,velocity,target,dt,k=5,d=1){
   const ax=target.x-current.x,ay=target.y-current.y,az=target.z-current.z;
   velocity.x+=(ax*k*k-2*d*k*velocity.x)*dt;
   velocity.y+=(ay*k*k-2*d*k*velocity.y)*dt;
   velocity.z+=(az*k*k-2*d*k*velocity.z)*dt;
   current.addScaledVector(velocity,dt);
  }
  update({vehicle,heading=0,speed=0,delta=1/60,routeDirection=null,lateralAccel=0,roadQuality=1,grade=0,turnAnticipation=0,lookAround=0}){
   if(!vehicle)return;
   const dt=Math.min(Math.max(delta,.001),.05),c=this.cfg,T=global.THREE;
   this.clock+=dt;
   const yawTarget=heading;
   if(!this.initialized){
    this.yaw=yawTarget;this.position.copy(vehicle.position);this.look.copy(vehicle.position);this.initialized=true;
   }
   let yawDiff=((yawTarget-this.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
   [this.yaw,this.yawVelocity]=this._spring(this.yaw,this.yawVelocity,this.yaw+yawDiff,c.yawDamping,c.damping,dt);
   const forward=routeDirection?routeDirection.clone().normalize():new T.Vector3(Math.sin(this.yaw),0,-Math.cos(this.yaw));
   const right=new T.Vector3(-forward.z,0,forward.x);
   const kmh=Math.max(0,speed),speed01=Math.min(1,kmh/c.speedForFast);
   const accelOffset=Math.max(-.35,Math.min(.65,(vehicle.userData.longitudinalAccel||0)*c.accelLag));
   const lateralOffset=Math.max(-.55,Math.min(.55,lateralAccel*.012));
   const rear=c.rear+speed01*.8+Math.max(0,accelOffset);
   const targetPos=vehicle.position.clone().addScaledVector(forward,-rear).addScaledVector(right,lateralOffset).add(new T.Vector3(0,c.height+speed01*.12,0));
   // Road grade subtly changes camera pitch; turn anticipation raises and advances the look point.
   const pitchTarget=-.045+Math.max(-.09,Math.min(.09,grade*.16))-Math.min(.055,Math.abs(lateralAccel)*.006);
   [this.pitch,this.pitchVelocity]=this._spring(this.pitch,this.pitchVelocity,pitchTarget,c.pitchDamping,c.damping,dt);
   const rollTarget=Math.max(-.075,Math.min(.075,-lateralAccel*.006));
   [this.roll,this.rollVelocity]=this._spring(this.roll,this.rollVelocity,rollTarget,c.rollDamping,c.damping,dt);
   this._smoothVec(this.position,this.velocity,targetPos,dt,c.spring,1);
   const lookTarget=vehicle.position.clone().addScaledVector(forward,c.lookAhead+turnAnticipation).add(new T.Vector3(0,1.05,0));
   this._smoothVec(this.look,this.lookVelocity,lookTarget,dt,6,1);
   // Smooth collision shortening: ray from vehicle roof to desired camera point.
   const rayDir=this.position.clone().sub(vehicle.position);const desiredDistance=rayDir.length();rayDir.normalize();
   this.raycaster.set(vehicle.position.clone().add(new T.Vector3(0,1.1,0)),rayDir);this.raycaster.far=desiredDistance;
   const hits=this.obstacles.length?this.raycaster.intersectObjects(this.obstacles,true):[];
   if(hits.length){const safe=Math.max(1.25,hits[0].distance-c.collisionRadius);const collisionTarget=vehicle.position.clone().addScaledVector(rayDir,safe);this.position.lerp(collisionTarget,1-Math.exp(-14*dt))}
   // Tiny suspension/road texture motion. Smooth surfaces use roadQuality near zero.
   const shakeAmp=c.shake*(.15+speed01)*Math.max(0,Math.min(1,roadQuality));
   this.position.y+=Math.sin(this.clock*17.3)*shakeAmp*.22+Math.sin(this.clock*29.1)*shakeAmp*.08;
   this.look.addScaledVector(right,lookAround);
   this.camera.position.copy(this.position);
   this.camera.up.set(0,1,0);
   this.camera.lookAt(this.look);
   this.camera.rotateX(this.pitch);
   this.camera.rotateZ(this.roll);
   const targetFov=c.fovIdle+(c.fovFast-c.fovIdle)*speed01;
   this.lastFov+=(targetFov-this.lastFov)*(1-Math.exp(-2.8*dt));
   this.camera.fov=this.lastFov;this.camera.updateProjectionMatrix();
  }
  reset(){this.initialized=false;this.velocity.set(0,0,0);this.lookVelocity.set(0,0,0);this.yawVelocity=this.pitchVelocity=this.rollVelocity=0}
 }
 global.ChaseCamera3D=ChaseCamera3D;
})(window);
