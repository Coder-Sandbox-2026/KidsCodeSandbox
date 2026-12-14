import*as Cn from"three";var N={IDLE:"IDLE",GATHERING:"GATHERING",FORMING:"FORMING",SUSTAINED:"SUSTAINED",DESTABILIZING:"DESTABILIZING",DISSIPATING:"DISSIPATING",FINISHED:"FINISHED"};import{ParticleLightManager as dc}from"./ParticleLightManager.js";import{ThunderBoltDefaults as Fr}from"./config.js";var ur=1;var dr=3,xs=0,fr=1,zt=2;var ce=1,It=2;var pr=100;var mr=204,gr=205;var jn=0,Qn=1,ts=2,Wi=3,es=4,is=5,ns=6,ss=7,ys=0,xr=1,yr=2;var vs=1,_s=2,Ss=3,Ms=4,bs=5,Es=6,ws=7;var Ts=300;var vr=302;var Ie=1e3,Jt=1001,rs=1002;var ai=1006;var _r=1008;var Sr=1009;var Mr=1015;var br=1023;var je=2300,Xi=2301,ki=2302,as=2303,os=2400,ls=2401,cs=2402;var oi="",St="srgb",hs="srgb-linear",us="linear",zi="srgb";var Gi=7680;var Er=519;var As=35044,st=35048;var $e=2e3,ds=2001;function kr(d){for(let t=d.length-1;t>=0;--t)if(d[t]>=65535)return!0;return!1}function zr(d){return ArrayBuffer.isView(d)&&!(d instanceof DataView)}function qi(d){return document.createElementNS("http://www.w3.org/1999/xhtml",d)}var ks={},Pe=null;function fs(...d){let t="THREE."+d.shift();Pe?Pe("log",t,...d):console.log(t,...d)}function wr(d){let t=d[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=d[1];e&&e.isStackTrace?d[0]+=" "+e.getLocation():d[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return d}function Q(...d){d=wr(d);let t="THREE."+d.shift();if(Pe)Pe("warn",t,...d);else{let e=d[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...d)}}function K(...d){d=wr(d);let t="THREE."+d.shift();if(Pe)Pe("error",t,...d);else{let e=d[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...d)}}function Vi(...d){let t=d.join(" ");t in ks||(ks[t]=!0,Q(...d))}var Gr={[jn]:jn,[ts]:ns,[es]:es,[Wi]:is,[Qn]:Qn,[ns]:ts,[ss]:ss,[is]:Wi},Kt=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let s=n.indexOf(e);s!==-1&&n.splice(s,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let s=0,r=n.length;s<r;s++)n[s].call(this,t);t.target=null}}},at=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var mc=Math.PI/180,Vr=180/Math.PI;function he(){let d=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(at[d&255]+at[d>>8&255]+at[d>>16&255]+at[d>>24&255]+"-"+at[t&255]+at[t>>8&255]+"-"+at[t>>16&15|64]+at[t>>24&255]+"-"+at[e&63|128]+at[e>>8&255]+"-"+at[e>>16&255]+at[e>>24&255]+at[i&255]+at[i>>8&255]+at[i>>16&255]+at[i>>24&255]).toLowerCase()}function H(d,t,e){return Math.max(t,Math.min(e,d))}function Hr(d,t){return(d%t+t)%t}function In(d,t,e){return(1-e)*d+e*t}function pn(d){switch(d.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Tr(d,t){if(t.constructor===Float32Array)return d;let e=pn(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(d/e,-1)}function Ar(d,t){if(t.constructor===Float32Array)return d;let e=pn(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(d*e)}var X=class{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=H(this.x,t.x,e.x),this.y=H(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=H(this.x,t,e),this.y=H(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(H(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(H(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),s=this.x-t.x,r=this.y-t.y;return this.x=s*i-r*n+t.x,this.y=s*n+r*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},kt=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,s,r,a){let o=i[n+0],c=i[n+1],l=i[n+2],h=i[n+3],u=s[r+0],f=s[r+1],p=s[r+2],m=s[r+3];if(h!==m||o!==u||c!==f||l!==p){let g=o*u+c*f+l*p+h*m;g<0&&(u=-u,f=-f,p=-p,m=-m,g=-g);let x=1-a;if(g<.9995){let v=Math.acos(g),S=Math.sin(v);x=Math.sin(x*v)/S,a=Math.sin(a*v)/S,o=o*x+u*a,c=c*x+f*a,l=l*x+p*a,h=h*x+m*a}else{o=o*x+u*a,c=c*x+f*a,l=l*x+p*a,h=h*x+m*a;let v=1/Math.sqrt(o*o+c*c+l*l+h*h);o*=v,c*=v,l*=v,h*=v}}t[e]=o,t[e+1]=c,t[e+2]=l,t[e+3]=h}static multiplyQuaternionsFlat(t,e,i,n,s,r){let a=i[n],o=i[n+1],c=i[n+2],l=i[n+3],h=s[r],u=s[r+1],f=s[r+2],p=s[r+3];return t[e]=a*p+l*h+o*f-c*u,t[e+1]=o*p+l*u+c*h-a*f,t[e+2]=c*p+l*f+a*u-o*h,t[e+3]=l*p-a*h-o*u-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,s=t._z,r=t._order,a=Math.cos,o=Math.sin,c=a(i/2),l=a(n/2),h=a(s/2),u=o(i/2),f=o(n/2),p=o(s/2);switch(r){case"XYZ":this._x=u*l*h+c*f*p,this._y=c*f*h-u*l*p,this._z=c*l*p+u*f*h,this._w=c*l*h-u*f*p;break;case"YXZ":this._x=u*l*h+c*f*p,this._y=c*f*h-u*l*p,this._z=c*l*p-u*f*h,this._w=c*l*h+u*f*p;break;case"ZXY":this._x=u*l*h-c*f*p,this._y=c*f*h+u*l*p,this._z=c*l*p+u*f*h,this._w=c*l*h-u*f*p;break;case"ZYX":this._x=u*l*h-c*f*p,this._y=c*f*h+u*l*p,this._z=c*l*p-u*f*h,this._w=c*l*h+u*f*p;break;case"YZX":this._x=u*l*h+c*f*p,this._y=c*f*h+u*l*p,this._z=c*l*p-u*f*h,this._w=c*l*h-u*f*p;break;case"XZY":this._x=u*l*h-c*f*p,this._y=c*f*h-u*l*p,this._z=c*l*p+u*f*h,this._w=c*l*h+u*f*p;break;default:Q("Quaternion: .setFromEuler() encountered an unknown order: "+r)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],s=e[8],r=e[1],a=e[5],o=e[9],c=e[2],l=e[6],h=e[10],u=i+a+h;if(u>0){let f=.5/Math.sqrt(u+1);this._w=.25/f,this._x=(l-o)*f,this._y=(s-c)*f,this._z=(r-n)*f}else if(i>a&&i>h){let f=2*Math.sqrt(1+i-a-h);this._w=(l-o)/f,this._x=.25*f,this._y=(n+r)/f,this._z=(s+c)/f}else if(a>h){let f=2*Math.sqrt(1+a-i-h);this._w=(s-c)/f,this._x=(n+r)/f,this._y=.25*f,this._z=(o+l)/f}else{let f=2*Math.sqrt(1+h-i-a);this._w=(r-n)/f,this._x=(s+c)/f,this._y=(o+l)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(H(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,s=t._z,r=t._w,a=e._x,o=e._y,c=e._z,l=e._w;return this._x=i*l+r*a+n*c-s*o,this._y=n*l+r*o+s*a-i*c,this._z=s*l+r*c+i*o-n*a,this._w=r*l-i*a-n*o-s*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,n=t._y,s=t._z,r=t._w,a=this.dot(t);a<0&&(i=-i,n=-n,s=-s,r=-r,a=-a);let o=1-e;if(a<.9995){let c=Math.acos(a),l=Math.sin(c);o=Math.sin(o*c)/l,e=Math.sin(e*c)/l,this._x=this._x*o+i*e,this._y=this._y*o+n*e,this._z=this._z*o+s*e,this._w=this._w*o+r*e,this._onChangeCallback()}else this._x=this._x*o+i*e,this._y=this._y*o+n*e,this._z=this._z*o+s*e,this._w=this._w*o+r*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),s*Math.sin(e),s*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},y=class{static{this.prototype.isVector3=!0}constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(zs.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(zs.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,s=t.elements;return this.x=s[0]*e+s[3]*i+s[6]*n,this.y=s[1]*e+s[4]*i+s[7]*n,this.z=s[2]*e+s[5]*i+s[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,s=t.elements,r=1/(s[3]*e+s[7]*i+s[11]*n+s[15]);return this.x=(s[0]*e+s[4]*i+s[8]*n+s[12])*r,this.y=(s[1]*e+s[5]*i+s[9]*n+s[13])*r,this.z=(s[2]*e+s[6]*i+s[10]*n+s[14])*r,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,s=t.x,r=t.y,a=t.z,o=t.w,c=2*(r*n-a*i),l=2*(a*e-s*n),h=2*(s*i-r*e);return this.x=e+o*c+r*h-a*l,this.y=i+o*l+a*c-s*h,this.z=n+o*h+s*l-r*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,s=t.elements;return this.x=s[0]*e+s[4]*i+s[8]*n,this.y=s[1]*e+s[5]*i+s[9]*n,this.z=s[2]*e+s[6]*i+s[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=H(this.x,t.x,e.x),this.y=H(this.y,t.y,e.y),this.z=H(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=H(this.x,t,e),this.y=H(this.y,t,e),this.z=H(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(H(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,s=t.z,r=e.x,a=e.y,o=e.z;return this.x=n*o-s*a,this.y=s*r-i*o,this.z=i*a-n*r,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return Pn.copy(this).projectOnVector(t),this.sub(Pn)}reflect(t){return this.sub(Pn.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(H(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Pn=new y,zs=new kt,B=class{static{this.prototype.isMatrix3=!0}constructor(t,e,i,n,s,r,a,o,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,s,r,a,o,c)}set(t,e,i,n,s,r,a,o,c){let l=this.elements;return l[0]=t,l[1]=n,l[2]=a,l[3]=e,l[4]=s,l[5]=o,l[6]=i,l[7]=r,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,s=this.elements,r=i[0],a=i[3],o=i[6],c=i[1],l=i[4],h=i[7],u=i[2],f=i[5],p=i[8],m=n[0],g=n[3],x=n[6],v=n[1],S=n[4],M=n[7],b=n[2],T=n[5],A=n[8];return s[0]=r*m+a*v+o*b,s[3]=r*g+a*S+o*T,s[6]=r*x+a*M+o*A,s[1]=c*m+l*v+h*b,s[4]=c*g+l*S+h*T,s[7]=c*x+l*M+h*A,s[2]=u*m+f*v+p*b,s[5]=u*g+f*S+p*T,s[8]=u*x+f*M+p*A,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],r=t[4],a=t[5],o=t[6],c=t[7],l=t[8];return e*r*l-e*a*c-i*s*l+i*a*o+n*s*c-n*r*o}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],r=t[4],a=t[5],o=t[6],c=t[7],l=t[8],h=l*r-a*c,u=a*o-l*s,f=c*s-r*o,p=e*h+i*u+n*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return t[0]=h*m,t[1]=(n*c-l*i)*m,t[2]=(a*i-n*r)*m,t[3]=u*m,t[4]=(l*e-n*o)*m,t[5]=(n*s-a*e)*m,t[6]=f*m,t[7]=(i*o-c*e)*m,t[8]=(r*e-i*s)*m,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,s,r,a){let o=Math.cos(s),c=Math.sin(s);return this.set(i*o,i*c,-i*(o*r+c*a)+r+t,-n*c,n*o,-n*(-c*r+o*a)+a+e,0,0,1),this}scale(t,e){return Vi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Dn.makeScale(t,e)),this}rotate(t){return Vi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Dn.makeRotation(-t)),this}translate(t,e){return Vi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Dn.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}},Dn=new B,Gs=new B().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Vs=new B().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Wr(){let d={enabled:!0,workingColorSpace:hs,spaces:{},convert:function(n,s,r){return this.enabled===!1||s===r||!s||!r||(this.spaces[s].transfer===zi&&(n.r=Ot(n.r),n.g=Ot(n.g),n.b=Ot(n.b)),this.spaces[s].primaries!==this.spaces[r].primaries&&(n.applyMatrix3(this.spaces[s].toXYZ),n.applyMatrix3(this.spaces[r].fromXYZ)),this.spaces[r].transfer===zi&&(n.r=Ce(n.r),n.g=Ce(n.g),n.b=Ce(n.b))),n},workingToColorSpace:function(n,s){return this.convert(n,this.workingColorSpace,s)},colorSpaceToWorking:function(n,s){return this.convert(n,s,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===oi?us:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,s=this.workingColorSpace){return n.fromArray(this.spaces[s].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,s,r){return n.copy(this.spaces[r].fromXYZ).multiply(this.spaces[s].toXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return d.define({[hs]:{primaries:t,whitePoint:i,transfer:us,toXYZ:Gs,fromXYZ:Vs,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:St},outputColorSpaceConfig:{drawingBufferColorSpace:St}},[St]:{primaries:t,whitePoint:i,transfer:zi,toXYZ:Gs,fromXYZ:Vs,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:St}}}),d}var _t=Wr();function Ot(d){return d<.04045?d*.0773993808:Math.pow(d*.9478672986+.0521327014,2.4)}function Ce(d){return d<.0031308?d*12.92:1.055*Math.pow(d,.41666)-.055}var fe,Yi=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{fe===void 0&&(fe=qi("canvas")),fe.width=t.width,fe.height=t.height;let n=fe.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=fe}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=qi("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),s=n.data;for(let r=0;r<s.length;r++)s[r]=Ot(s[r]/255)*255;return i.putImageData(n,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(Ot(e[i]/255)*255):e[i]=Ot(e[i]);return{data:e,width:t.width,height:t.height}}else return Q("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Xr=0,Zi=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Xr++}),this.uuid=he(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let s;if(Array.isArray(n)){s=[];for(let r=0,a=n.length;r<a;r++)n[r].isDataTexture?s.push(Ln(n[r].image)):s.push(Ln(n[r]))}else s=Ln(n);i.url=s}return e||(t.images[this.uuid]=i),i}};function Ln(d){return typeof HTMLImageElement<"u"&&d instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&d instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&d instanceof ImageBitmap?Yi.getDataURL(d):d.data?{data:Array.from(d.data),width:d.width,height:d.height,type:d.data.constructor.name}:(Q("Texture: Unable to serialize Texture."),{})}var qr=0,Nn=new y,ae=class d extends Kt{constructor(t=d.DEFAULT_IMAGE,e=d.DEFAULT_MAPPING,i=Jt,n=Jt,s=ai,r=_r,a=br,o=Sr,c=d.DEFAULT_ANISOTROPY,l=oi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:qr++}),this.uuid=he(),this.name="",this.source=new Zi(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=s,this.minFilter=r,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=o,this.offset=new X(0,0),this.repeat=new X(1,1),this.center=new X(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new B,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=l,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Nn).x}get height(){return this.source.getSize(Nn).y}get depth(){return this.source.getSize(Nn).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){Q(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Q(`Texture.setValues(): property '${e}' does not exist.`);continue}n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Ts)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case Ie:t.x=t.x-Math.floor(t.x);break;case Jt:t.x=t.x<0?0:1;break;case rs:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case Ie:t.y=t.y-Math.floor(t.y);break;case Jt:t.y=t.y<0?0:1;break;case rs:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};ae.DEFAULT_IMAGE=null;ae.DEFAULT_MAPPING=Ts;ae.DEFAULT_ANISOTROPY=1;var oe=class{static{this.prototype.isVector4=!0}constructor(t=0,e=0,i=0,n=1){this.x=t,this.y=e,this.z=i,this.w=n}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,n){return this.x=t,this.y=e,this.z=i,this.w=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,s=this.w,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*n+r[12]*s,this.y=r[1]*e+r[5]*i+r[9]*n+r[13]*s,this.z=r[2]*e+r[6]*i+r[10]*n+r[14]*s,this.w=r[3]*e+r[7]*i+r[11]*n+r[15]*s,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,i,n,s,o=t.elements,c=o[0],l=o[4],h=o[8],u=o[1],f=o[5],p=o[9],m=o[2],g=o[6],x=o[10];if(Math.abs(l-u)<.01&&Math.abs(h-m)<.01&&Math.abs(p-g)<.01){if(Math.abs(l+u)<.1&&Math.abs(h+m)<.1&&Math.abs(p+g)<.1&&Math.abs(c+f+x-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let S=(c+1)/2,M=(f+1)/2,b=(x+1)/2,T=(l+u)/4,A=(h+m)/4,I=(p+g)/4;return S>M&&S>b?S<.01?(i=0,n=.707106781,s=.707106781):(i=Math.sqrt(S),n=T/i,s=A/i):M>b?M<.01?(i=.707106781,n=0,s=.707106781):(n=Math.sqrt(M),i=T/n,s=I/n):b<.01?(i=.707106781,n=.707106781,s=0):(s=Math.sqrt(b),i=A/s,n=I/s),this.set(i,n,s,e),this}let v=Math.sqrt((g-p)*(g-p)+(h-m)*(h-m)+(u-l)*(u-l));return Math.abs(v)<.001&&(v=1),this.x=(g-p)/v,this.y=(h-m)/v,this.z=(u-l)/v,this.w=Math.acos((c+f+x-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=H(this.x,t.x,e.x),this.y=H(this.y,t.y,e.y),this.z=H(this.z,t.z,e.z),this.w=H(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=H(this.x,t,e),this.y=H(this.y,t,e),this.z=H(this.z,t,e),this.w=H(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(H(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};var ct=class d{static{this.prototype.isMatrix4=!0}constructor(t,e,i,n,s,r,a,o,c,l,h,u,f,p,m,g){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,s,r,a,o,c,l,h,u,f,p,m,g)}set(t,e,i,n,s,r,a,o,c,l,h,u,f,p,m,g){let x=this.elements;return x[0]=t,x[4]=e,x[8]=i,x[12]=n,x[1]=s,x[5]=r,x[9]=a,x[13]=o,x[2]=c,x[6]=l,x[10]=h,x[14]=u,x[3]=f,x[7]=p,x[11]=m,x[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new d().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,n=1/pe.setFromMatrixColumn(t,0).length(),s=1/pe.setFromMatrixColumn(t,1).length(),r=1/pe.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*s,e[5]=i[5]*s,e[6]=i[6]*s,e[7]=0,e[8]=i[8]*r,e[9]=i[9]*r,e[10]=i[10]*r,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,s=t.z,r=Math.cos(i),a=Math.sin(i),o=Math.cos(n),c=Math.sin(n),l=Math.cos(s),h=Math.sin(s);if(t.order==="XYZ"){let u=r*l,f=r*h,p=a*l,m=a*h;e[0]=o*l,e[4]=-o*h,e[8]=c,e[1]=f+p*c,e[5]=u-m*c,e[9]=-a*o,e[2]=m-u*c,e[6]=p+f*c,e[10]=r*o}else if(t.order==="YXZ"){let u=o*l,f=o*h,p=c*l,m=c*h;e[0]=u+m*a,e[4]=p*a-f,e[8]=r*c,e[1]=r*h,e[5]=r*l,e[9]=-a,e[2]=f*a-p,e[6]=m+u*a,e[10]=r*o}else if(t.order==="ZXY"){let u=o*l,f=o*h,p=c*l,m=c*h;e[0]=u-m*a,e[4]=-r*h,e[8]=p+f*a,e[1]=f+p*a,e[5]=r*l,e[9]=m-u*a,e[2]=-r*c,e[6]=a,e[10]=r*o}else if(t.order==="ZYX"){let u=r*l,f=r*h,p=a*l,m=a*h;e[0]=o*l,e[4]=p*c-f,e[8]=u*c+m,e[1]=o*h,e[5]=m*c+u,e[9]=f*c-p,e[2]=-c,e[6]=a*o,e[10]=r*o}else if(t.order==="YZX"){let u=r*o,f=r*c,p=a*o,m=a*c;e[0]=o*l,e[4]=m-u*h,e[8]=p*h+f,e[1]=h,e[5]=r*l,e[9]=-a*l,e[2]=-c*l,e[6]=f*h+p,e[10]=u-m*h}else if(t.order==="XZY"){let u=r*o,f=r*c,p=a*o,m=a*c;e[0]=o*l,e[4]=-h,e[8]=c*l,e[1]=u*h+m,e[5]=r*l,e[9]=f*h-p,e[2]=p*h-f,e[6]=a*l,e[10]=m*h+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Yr,t,Zr)}lookAt(t,e,i){let n=this.elements;return pt.subVectors(t,e),pt.lengthSq()===0&&(pt.z=1),pt.normalize(),Xt.crossVectors(i,pt),Xt.lengthSq()===0&&(Math.abs(i.z)===1?pt.x+=1e-4:pt.z+=1e-4,pt.normalize(),Xt.crossVectors(i,pt)),Xt.normalize(),mi.crossVectors(pt,Xt),n[0]=Xt.x,n[4]=mi.x,n[8]=pt.x,n[1]=Xt.y,n[5]=mi.y,n[9]=pt.y,n[2]=Xt.z,n[6]=mi.z,n[10]=pt.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,s=this.elements,r=i[0],a=i[4],o=i[8],c=i[12],l=i[1],h=i[5],u=i[9],f=i[13],p=i[2],m=i[6],g=i[10],x=i[14],v=i[3],S=i[7],M=i[11],b=i[15],T=n[0],A=n[4],I=n[8],E=n[12],R=n[1],D=n[5],P=n[9],w=n[13],_=n[2],L=n[6],G=n[10],U=n[14],F=n[3],W=n[7],Z=n[11],$=n[15];return s[0]=r*T+a*R+o*_+c*F,s[4]=r*A+a*D+o*L+c*W,s[8]=r*I+a*P+o*G+c*Z,s[12]=r*E+a*w+o*U+c*$,s[1]=l*T+h*R+u*_+f*F,s[5]=l*A+h*D+u*L+f*W,s[9]=l*I+h*P+u*G+f*Z,s[13]=l*E+h*w+u*U+f*$,s[2]=p*T+m*R+g*_+x*F,s[6]=p*A+m*D+g*L+x*W,s[10]=p*I+m*P+g*G+x*Z,s[14]=p*E+m*w+g*U+x*$,s[3]=v*T+S*R+M*_+b*F,s[7]=v*A+S*D+M*L+b*W,s[11]=v*I+S*P+M*G+b*Z,s[15]=v*E+S*w+M*U+b*$,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],s=t[12],r=t[1],a=t[5],o=t[9],c=t[13],l=t[2],h=t[6],u=t[10],f=t[14],p=t[3],m=t[7],g=t[11],x=t[15],v=o*f-c*u,S=a*f-c*h,M=a*u-o*h,b=r*f-c*l,T=r*u-o*l,A=r*h-a*l;return e*(m*v-g*S+x*M)-i*(p*v-g*b+x*T)+n*(p*S-m*b+x*A)-s*(p*M-m*T+g*A)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],n=t[8],s=t[1],r=t[5],a=t[9],o=t[2],c=t[6],l=t[10];return e*(r*l-a*c)-i*(s*l-a*o)+n*(s*c-r*o)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],r=t[4],a=t[5],o=t[6],c=t[7],l=t[8],h=t[9],u=t[10],f=t[11],p=t[12],m=t[13],g=t[14],x=t[15],v=e*a-i*r,S=e*o-n*r,M=e*c-s*r,b=i*o-n*a,T=i*c-s*a,A=n*c-s*o,I=l*m-h*p,E=l*g-u*p,R=l*x-f*p,D=h*g-u*m,P=h*x-f*m,w=u*x-f*g,_=v*w-S*P+M*D+b*R-T*E+A*I;if(_===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let L=1/_;return t[0]=(a*w-o*P+c*D)*L,t[1]=(n*P-i*w-s*D)*L,t[2]=(m*A-g*T+x*b)*L,t[3]=(u*T-h*A-f*b)*L,t[4]=(o*R-r*w-c*E)*L,t[5]=(e*w-n*R+s*E)*L,t[6]=(g*M-p*A-x*S)*L,t[7]=(l*A-u*M+f*S)*L,t[8]=(r*P-a*R+c*I)*L,t[9]=(i*R-e*P-s*I)*L,t[10]=(p*T-m*M+x*v)*L,t[11]=(h*M-l*T-f*v)*L,t[12]=(a*E-r*D-o*I)*L,t[13]=(e*D-i*E+n*I)*L,t[14]=(m*S-p*b-g*v)*L,t[15]=(l*b-h*S+u*v)*L,this}scale(t){let e=this.elements,i=t.x,n=t.y,s=t.z;return e[0]*=i,e[4]*=n,e[8]*=s,e[1]*=i,e[5]*=n,e[9]*=s,e[2]*=i,e[6]*=n,e[10]*=s,e[3]*=i,e[7]*=n,e[11]*=s,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),s=1-i,r=t.x,a=t.y,o=t.z,c=s*r,l=s*a;return this.set(c*r+i,c*a-n*o,c*o+n*a,0,c*a+n*o,l*a+i,l*o-n*r,0,c*o-n*a,l*o+n*r,s*o*o+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,s,r){return this.set(1,i,s,0,t,1,r,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,s=e._x,r=e._y,a=e._z,o=e._w,c=s+s,l=r+r,h=a+a,u=s*c,f=s*l,p=s*h,m=r*l,g=r*h,x=a*h,v=o*c,S=o*l,M=o*h,b=i.x,T=i.y,A=i.z;return n[0]=(1-(m+x))*b,n[1]=(f+M)*b,n[2]=(p-S)*b,n[3]=0,n[4]=(f-M)*T,n[5]=(1-(u+x))*T,n[6]=(g+v)*T,n[7]=0,n[8]=(p+S)*A,n[9]=(g-v)*A,n[10]=(1-(u+m))*A,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements;t.x=n[12],t.y=n[13],t.z=n[14];let s=this.determinantAffine();if(s===0)return i.set(1,1,1),e.identity(),this;let r=pe.set(n[0],n[1],n[2]).length(),a=pe.set(n[4],n[5],n[6]).length(),o=pe.set(n[8],n[9],n[10]).length();s<0&&(r=-r),Et.copy(this);let c=1/r,l=1/a,h=1/o;return Et.elements[0]*=c,Et.elements[1]*=c,Et.elements[2]*=c,Et.elements[4]*=l,Et.elements[5]*=l,Et.elements[6]*=l,Et.elements[8]*=h,Et.elements[9]*=h,Et.elements[10]*=h,e.setFromRotationMatrix(Et),i.x=r,i.y=a,i.z=o,this}makePerspective(t,e,i,n,s,r,a=$e,o=!1){let c=this.elements,l=2*s/(e-t),h=2*s/(i-n),u=(e+t)/(e-t),f=(i+n)/(i-n),p,m;if(o)p=s/(r-s),m=r*s/(r-s);else if(a===$e)p=-(r+s)/(r-s),m=-2*r*s/(r-s);else if(a===ds)p=-r/(r-s),m=-r*s/(r-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=l,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=h,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,n,s,r,a=$e,o=!1){let c=this.elements,l=2/(e-t),h=2/(i-n),u=-(e+t)/(e-t),f=-(i+n)/(i-n),p,m;if(o)p=1/(r-s),m=r/(r-s);else if(a===$e)p=-2/(r-s),m=-(r+s)/(r-s);else if(a===ds)p=-1/(r-s),m=-s/(r-s);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=l,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=h,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}},pe=new y,Et=new ct,Yr=new y(0,0,0),Zr=new y(1,1,1),Xt=new y,mi=new y,pt=new y,Hs=new ct,Ws=new kt,De=class d{constructor(t=0,e=0,i=0,n=d.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,s=n[0],r=n[4],a=n[8],o=n[1],c=n[5],l=n[9],h=n[2],u=n[6],f=n[10];switch(e){case"XYZ":this._y=Math.asin(H(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-r,s)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-H(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(o,c)):(this._y=Math.atan2(-h,s),this._z=0);break;case"ZXY":this._x=Math.asin(H(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-h,f),this._z=Math.atan2(-r,c)):(this._y=0,this._z=Math.atan2(o,s));break;case"ZYX":this._y=Math.asin(-H(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(u,f),this._z=Math.atan2(o,s)):(this._x=0,this._z=Math.atan2(-r,c));break;case"YZX":this._z=Math.asin(H(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-h,s)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-H(r,-1,1)),Math.abs(r)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(a,s)):(this._x=Math.atan2(-l,f),this._y=0);break;default:Q("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return Hs.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Hs,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return Ws.setFromEuler(this),this.setFromQuaternion(Ws,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};De.DEFAULT_ORDER="XYZ";var Ji=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},Jr=0,Xs=new y,me=new kt,Dt=new ct,gi=new y,He=new y,Kr=new y,$r=new kt,qs=new y(1,0,0),Ys=new y(0,1,0),Zs=new y(0,0,1),Js={type:"added"},jr={type:"removed"},ge={type:"childadded",child:null},Bn={type:"childremoved",child:null},Mt=class d extends Kt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Jr++}),this.uuid=he(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=d.DEFAULT_UP.clone();let t=new y,e=new De,i=new kt,n=new y(1,1,1);function s(){i.setFromEuler(e,!1)}function r(){e.setFromQuaternion(i,void 0,!1)}e._onChange(s),i._onChange(r),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new ct},normalMatrix:{value:new B}}),this.matrix=new ct,this.matrixWorld=new ct,this.matrixAutoUpdate=d.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=d.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Ji,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return me.setFromAxisAngle(t,e),this.quaternion.multiply(me),this}rotateOnWorldAxis(t,e){return me.setFromAxisAngle(t,e),this.quaternion.premultiply(me),this}rotateX(t){return this.rotateOnAxis(qs,t)}rotateY(t){return this.rotateOnAxis(Ys,t)}rotateZ(t){return this.rotateOnAxis(Zs,t)}translateOnAxis(t,e){return Xs.copy(t).applyQuaternion(this.quaternion),this.position.add(Xs.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(qs,t)}translateY(t){return this.translateOnAxis(Ys,t)}translateZ(t){return this.translateOnAxis(Zs,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Dt.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?gi.copy(t):gi.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),He.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Dt.lookAt(He,gi,this.up):Dt.lookAt(gi,He,this.up),this.quaternion.setFromRotationMatrix(Dt),n&&(Dt.extractRotation(n.matrixWorld),me.setFromRotationMatrix(Dt),this.quaternion.premultiply(me.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(K("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(Js),ge.child=t,this.dispatchEvent(ge),ge.child=null):K("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(jr),Bn.child=t,this.dispatchEvent(Bn),Bn.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Dt.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Dt.multiply(t.parent.matrixWorld)),t.applyMatrix4(Dt),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(Js),ge.child=t,this.dispatchEvent(ge),ge.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let r=this.children[i].getObjectByProperty(t,e);if(r!==void 0)return r}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let s=0,r=n.length;s<r;s++)n[s].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(He,t,Kr),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(He,$r,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,n=t.z,s=this.matrix.elements;s[12]+=e-s[0]*e-s[4]*i-s[8]*n,s[13]+=i-s[1]*e-s[5]*i-s[9]*n,s[14]+=n-s[2]*e-s[6]*i-s[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].updateWorldMatrix(!1,!0,i)}}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};n.uuid=this.uuid,n.type=this.type,n.name=this.name,n.castShadow=this.castShadow,n.receiveShadow=this.receiveShadow,n.visible=this.visible,n.frustumCulled=this.frustumCulled,n.renderOrder=this.renderOrder,n.static=this.static,n.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(n.type="InstancedMesh",n.count=this.count,n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(a=>({...a,boundingBox:a.boundingBox?a.boundingBox.toJSON():void 0,boundingSphere:a.boundingSphere?a.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(a=>({...a})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON()));function s(a,o){return a[o.uuid]===void 0&&(a[o.uuid]=o.toJSON(t)),o.uuid}if(this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=s(t.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let o=a.shapes;if(Array.isArray(o))for(let c=0,l=o.length;c<l;c++){let h=o[c];s(t.shapes,h)}else s(t.shapes,o)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let o=0,c=this.material.length;o<c;o++)a.push(s(t.materials,this.material[o]));n.material=a}else n.material=s(t.materials,this.material);if(this.children.length>0){n.children=[];for(let a=0;a<this.children.length;a++)n.children.push(this.children[a].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let a=0;a<this.animations.length;a++){let o=this.animations[a];n.animations.push(s(t.animations,o))}}if(e){let a=r(t.geometries),o=r(t.materials),c=r(t.textures),l=r(t.images),h=r(t.shapes),u=r(t.skeletons),f=r(t.animations),p=r(t.nodes);a.length>0&&(i.geometries=a),o.length>0&&(i.materials=o),c.length>0&&(i.textures=c),l.length>0&&(i.images=l),h.length>0&&(i.shapes=h),u.length>0&&(i.skeletons=u),f.length>0&&(i.animations=f),p.length>0&&(i.nodes=p)}return i.object=n,i;function r(a){let o=[];for(let c in a){let l=a[c];delete l.metadata,o.push(l)}return o}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};Mt.DEFAULT_UP=new y(0,1,0);Mt.DEFAULT_MATRIX_AUTO_UPDATE=!0;Mt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var ht=class extends Mt{constructor(){super(),this.isGroup=!0,this.type="Group"}};var Rr={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},qt={h:0,s:0,l:0},xi={h:0,s:0,l:0};function Fn(d,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?d+(t-d)*6*e:e<1/2?t:e<2/3?d+(t-d)*6*(2/3-e):d}var k=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=St){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,_t.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=_t.workingColorSpace){return this.r=t,this.g=e,this.b=i,_t.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=_t.workingColorSpace){if(t=Hr(t,1),e=H(e,0,1),i=H(i,0,1),e===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+e):i+e-i*e,r=2*i-s;this.r=Fn(r,s,t+1/3),this.g=Fn(r,s,t),this.b=Fn(r,s,t-1/3)}return _t.colorSpaceToWorking(this,n),this}setStyle(t,e=St){function i(s){s!==void 0&&parseFloat(s)<1&&Q("Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let s,r=n[1],a=n[2];switch(r){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,e);if(s=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(s[4]),this.setRGB(Math.min(100,parseFloat(s[1]))/100,Math.min(100,parseFloat(s[2]))/100,Math.min(100,parseFloat(s[3]))/100,e);break;case"hsl":case"hsla":if(s=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(a))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,e);break;default:Q("Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let s=n[1],r=s.length;if(r===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,e);if(r===6)return this.setHex(parseInt(s,16),e);Q("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=St){let i=Rr[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Q("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=Ot(t.r),this.g=Ot(t.g),this.b=Ot(t.b),this}copyLinearToSRGB(t){return this.r=Ce(t.r),this.g=Ce(t.g),this.b=Ce(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=St){return _t.workingToColorSpace(ot.copy(this),t),Math.round(H(ot.r*255,0,255))*65536+Math.round(H(ot.g*255,0,255))*256+Math.round(H(ot.b*255,0,255))}getHexString(t=St){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=_t.workingColorSpace){_t.workingToColorSpace(ot.copy(this),e);let i=ot.r,n=ot.g,s=ot.b,r=Math.max(i,n,s),a=Math.min(i,n,s),o,c,l=(a+r)/2;if(a===r)o=0,c=0;else{let h=r-a;switch(c=l<=.5?h/(r+a):h/(2-r-a),r){case i:o=(n-s)/h+(n<s?6:0);break;case n:o=(s-i)/h+2;break;case s:o=(i-n)/h+4;break}o/=6}return t.h=o,t.s=c,t.l=l,t}getRGB(t,e=_t.workingColorSpace){return _t.workingToColorSpace(ot.copy(this),e),t.r=ot.r,t.g=ot.g,t.b=ot.b,t}getStyle(t=St){_t.workingToColorSpace(ot.copy(this),t);let e=ot.r,i=ot.g,n=ot.b;return t!==St?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(n*255)})`}offsetHSL(t,e,i){return this.getHSL(qt),this.setHSL(qt.h+t,qt.s+e,qt.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(qt),t.getHSL(xi);let i=In(qt.h,xi.h,e),n=In(qt.s,xi.s,e),s=In(qt.l,xi.l,e);return this.setHSL(i,n,s),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,s=t.elements;return this.r=s[0]*e+s[3]*i+s[6]*n,this.g=s[1]*e+s[4]*i+s[7]*n,this.b=s[2]*e+s[5]*i+s[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},ot=new k;k.NAMES=Rr;var wt=new y,Lt=new y,Un=new y,Nt=new y,xe=new y,ye=new y,Ks=new y,On=new y,kn=new y,zn=new y,Gn=new oe,Vn=new oe,Hn=new oe,Ut=class d{constructor(t=new y,e=new y,i=new y){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,n){n.subVectors(i,e),wt.subVectors(t,e),n.cross(wt);let s=n.lengthSq();return s>0?n.multiplyScalar(1/Math.sqrt(s)):n.set(0,0,0)}static getBarycoord(t,e,i,n,s){wt.subVectors(n,e),Lt.subVectors(i,e),Un.subVectors(t,e);let r=wt.dot(wt),a=wt.dot(Lt),o=wt.dot(Un),c=Lt.dot(Lt),l=Lt.dot(Un),h=r*c-a*a;if(h===0)return s.set(0,0,0),null;let u=1/h,f=(c*o-a*l)*u,p=(r*l-a*o)*u;return s.set(1-f-p,p,f)}static containsPoint(t,e,i,n){return this.getBarycoord(t,e,i,n,Nt)===null?!1:Nt.x>=0&&Nt.y>=0&&Nt.x+Nt.y<=1}static getInterpolation(t,e,i,n,s,r,a,o){return this.getBarycoord(t,e,i,n,Nt)===null?(o.x=0,o.y=0,"z"in o&&(o.z=0),"w"in o&&(o.w=0),null):(o.setScalar(0),o.addScaledVector(s,Nt.x),o.addScaledVector(r,Nt.y),o.addScaledVector(a,Nt.z),o)}static getInterpolatedAttribute(t,e,i,n,s,r){return Gn.setScalar(0),Vn.setScalar(0),Hn.setScalar(0),Gn.fromBufferAttribute(t,e),Vn.fromBufferAttribute(t,i),Hn.fromBufferAttribute(t,n),r.setScalar(0),r.addScaledVector(Gn,s.x),r.addScaledVector(Vn,s.y),r.addScaledVector(Hn,s.z),r}static isFrontFacing(t,e,i,n){return wt.subVectors(i,e),Lt.subVectors(t,e),wt.cross(Lt).dot(n)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,n){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[n]),this}setFromAttributeAndIndices(t,e,i,n){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return wt.subVectors(this.c,this.b),Lt.subVectors(this.a,this.b),wt.cross(Lt).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return d.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return d.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,n,s){return d.getInterpolation(t,this.a,this.b,this.c,e,i,n,s)}containsPoint(t){return d.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return d.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,n=this.b,s=this.c,r,a;xe.subVectors(n,i),ye.subVectors(s,i),On.subVectors(t,i);let o=xe.dot(On),c=ye.dot(On);if(o<=0&&c<=0)return e.copy(i);kn.subVectors(t,n);let l=xe.dot(kn),h=ye.dot(kn);if(l>=0&&h<=l)return e.copy(n);let u=o*h-l*c;if(u<=0&&o>=0&&l<=0&&o-l>0)return r=o/(o-l),e.copy(i).addScaledVector(xe,r);zn.subVectors(t,s);let f=xe.dot(zn),p=ye.dot(zn);if(p>=0&&f<=p)return e.copy(s);let m=f*c-o*p;if(m<=0&&c>=0&&p<=0)return a=c/(c-p),e.copy(i).addScaledVector(ye,a);let g=l*p-f*h;if(g<=0&&h-l>=0&&f-p>=0)return Ks.subVectors(s,n),a=(h-l)/(h-l+(f-p)),e.copy(n).addScaledVector(Ks,a);let x=1/(g+m+u);return r=m*x,a=u*x,e.copy(i).addScaledVector(xe,r).addScaledVector(ye,a)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},$t=class{constructor(t=new y(1/0,1/0,1/0),e=new y(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Tt.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Tt.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Tt.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let s=i.getAttribute("position");if(e===!0&&s!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let r=0,a=s.count;r<a;r++)t.isMesh===!0?t.getVertexPosition(r,Tt):Tt.fromBufferAttribute(s,r),Tt.applyMatrix4(t.matrixWorld),this.expandByPoint(Tt);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),yi.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),yi.copy(i.boundingBox)),yi.applyMatrix4(t.matrixWorld),this.union(yi)}let n=t.children;for(let s=0,r=n.length;s<r;s++)this.expandByObject(n[s],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Tt),Tt.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(We),vi.subVectors(this.max,We),ve.subVectors(t.a,We),_e.subVectors(t.b,We),Se.subVectors(t.c,We),Yt.subVectors(_e,ve),Zt.subVectors(Se,_e),ne.subVectors(ve,Se);let e=[0,-Yt.z,Yt.y,0,-Zt.z,Zt.y,0,-ne.z,ne.y,Yt.z,0,-Yt.x,Zt.z,0,-Zt.x,ne.z,0,-ne.x,-Yt.y,Yt.x,0,-Zt.y,Zt.x,0,-ne.y,ne.x,0];return!Wn(e,ve,_e,Se,vi)||(e=[1,0,0,0,1,0,0,0,1],!Wn(e,ve,_e,Se,vi))?!1:(_i.crossVectors(Yt,Zt),e=[_i.x,_i.y,_i.z],Wn(e,ve,_e,Se,vi))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Tt).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Tt).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(Bt[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),Bt[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),Bt[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),Bt[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),Bt[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),Bt[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),Bt[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),Bt[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(Bt),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},Bt=[new y,new y,new y,new y,new y,new y,new y,new y],Tt=new y,yi=new $t,ve=new y,_e=new y,Se=new y,Yt=new y,Zt=new y,ne=new y,We=new y,vi=new y,_i=new y,se=new y;function Wn(d,t,e,i,n){for(let s=0,r=d.length-3;s<=r;s+=3){se.fromArray(d,s);let a=n.x*Math.abs(se.x)+n.y*Math.abs(se.y)+n.z*Math.abs(se.z),o=t.dot(se),c=e.dot(se),l=i.dot(se);if(Math.max(-Math.max(o,c,l),Math.min(o,c,l))>a)return!1}return!0}var et=new y,Si=new X,Qr=0,q=class extends Kt{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Qr++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=As,this.updateRanges=[],this.gpuType=Mr,this.version=0,this._normalizationScale=t!==void 0?pn(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let n=0,s=this.itemSize;n<s;n++)this.array[t+n]=e.array[i+n];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)Si.fromBufferAttribute(this,e),Si.applyMatrix3(t),this.setXY(e,Si.x,Si.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)et.fromBufferAttribute(this,e),et.applyMatrix3(t),this.setXYZ(e,et.x,et.y,et.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)et.fromBufferAttribute(this,e),et.applyMatrix4(t),this.setXYZ(e,et.x,et.y,et.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)et.fromBufferAttribute(this,e),et.applyNormalMatrix(t),this.setXYZ(e,et.x,et.y,et.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)et.fromBufferAttribute(this,e),et.transformDirection(t),this.setXYZ(e,et.x,et.y,et.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this}setXYZW(t,e,i,n,s){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),s=this._normalize(s)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this.array[t+3]=s,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Tr(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Ar(t,this.array)}};var Ki=class extends q{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var $i=class extends q{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var it=class extends q{constructor(t,e,i){super(new Float32Array(t),e,i)}},ta=new $t,Xe=new y,Xn=new y,j=class{constructor(t=new y,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):ta.setFromPoints(t).getCenter(i);let n=0;for(let s=0,r=t.length;s<r;s++)n=Math.max(n,i.distanceToSquared(t[s]));return this.radius=Math.sqrt(n),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Xe.subVectors(t,this.center);let e=Xe.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),n=(i-this.radius)*.5;this.center.addScaledVector(Xe,n/i),this.radius+=n}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Xn.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Xe.copy(t.center).add(Xn)),this.expandByPoint(Xe.copy(t.center).sub(Xn))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},ea=0,vt=new ct,qn=new Mt,Me=new y,mt=new $t,qe=new $t,nt=new y,tt=class d extends Kt{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:ea++}),this.uuid=he(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(kr(t)?$i:Ki)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new B().getNormalMatrix(t);i.applyNormalMatrix(s),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(t),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return vt.makeRotationFromQuaternion(t),this.applyMatrix4(vt),this}rotateX(t){return vt.makeRotationX(t),this.applyMatrix4(vt),this}rotateY(t){return vt.makeRotationY(t),this.applyMatrix4(vt),this}rotateZ(t){return vt.makeRotationZ(t),this.applyMatrix4(vt),this}translate(t,e,i){return vt.makeTranslation(t,e,i),this.applyMatrix4(vt),this}scale(t,e,i){return vt.makeScale(t,e,i),this.applyMatrix4(vt),this}lookAt(t){return qn.lookAt(t),qn.updateMatrix(),this.applyMatrix4(qn.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Me).negate(),this.translate(Me.x,Me.y,Me.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let n=0,s=t.length;n<s;n++){let r=t[n];i.push(r.x,r.y,r.z||0)}this.setAttribute("position",new it(i,3))}else{let i=Math.min(t.length,e.count);for(let n=0;n<i;n++){let s=t[n];e.setXYZ(n,s.x,s.y,s.z||0)}t.length>e.count&&Q("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new $t);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){K("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new y(-1/0,-1/0,-1/0),new y(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,n=e.length;i<n;i++){let s=e[i];mt.setFromBufferAttribute(s),this.morphTargetsRelative?(nt.addVectors(this.boundingBox.min,mt.min),this.boundingBox.expandByPoint(nt),nt.addVectors(this.boundingBox.max,mt.max),this.boundingBox.expandByPoint(nt)):(this.boundingBox.expandByPoint(mt.min),this.boundingBox.expandByPoint(mt.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&K('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new j);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){K("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new y,1/0);return}if(t){let i=this.boundingSphere.center;if(mt.setFromBufferAttribute(t),e)for(let s=0,r=e.length;s<r;s++){let a=e[s];qe.setFromBufferAttribute(a),this.morphTargetsRelative?(nt.addVectors(mt.min,qe.min),mt.expandByPoint(nt),nt.addVectors(mt.max,qe.max),mt.expandByPoint(nt)):(mt.expandByPoint(qe.min),mt.expandByPoint(qe.max))}mt.getCenter(i);let n=0;for(let s=0,r=t.count;s<r;s++)nt.fromBufferAttribute(t,s),n=Math.max(n,i.distanceToSquared(nt));if(e)for(let s=0,r=e.length;s<r;s++){let a=e[s],o=this.morphTargetsRelative;for(let c=0,l=a.count;c<l;c++)nt.fromBufferAttribute(a,c),o&&(Me.fromBufferAttribute(t,c),nt.add(Me)),n=Math.max(n,i.distanceToSquared(nt))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&K('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){K("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,n=e.normal,s=e.uv,r=this.getAttribute("tangent");(r===void 0||r.count!==i.count)&&(r=new q(new Float32Array(4*i.count),4),this.setAttribute("tangent",r));let a=[],o=[],c=new Uint8Array(i.count);for(let E=0;E<i.count;E++)a[E]=new y,o[E]=new y;let l=new y,h=new y,u=new y,f=new X,p=new X,m=new X,g=new y,x=new y;function v(E,R,D){c[E]=c[R]=c[D]=1,l.fromBufferAttribute(i,E),h.fromBufferAttribute(i,R),u.fromBufferAttribute(i,D),f.fromBufferAttribute(s,E),p.fromBufferAttribute(s,R),m.fromBufferAttribute(s,D),h.sub(l),u.sub(l),p.sub(f),m.sub(f);let P=1/(p.x*m.y-m.x*p.y);isFinite(P)&&(g.copy(h).multiplyScalar(m.y).addScaledVector(u,-p.y).multiplyScalar(P),x.copy(u).multiplyScalar(p.x).addScaledVector(h,-m.x).multiplyScalar(P),a[E].add(g),a[R].add(g),a[D].add(g),o[E].add(x),o[R].add(x),o[D].add(x))}let S=this.groups;S.length===0&&(S=[{start:0,count:t.count}]);for(let E=0,R=S.length;E<R;++E){let D=S[E],P=D.start,w=D.count;for(let _=P,L=P+w;_<L;_+=3)v(t.getX(_+0),t.getX(_+1),t.getX(_+2))}let M=new y,b=new y,T=new y,A=new y;function I(E){T.fromBufferAttribute(n,E),A.copy(T);let R=a[E];M.copy(R),M.sub(T.multiplyScalar(T.dot(R))).normalize(),b.crossVectors(A,R);let P=b.dot(o[E])<0?-1:1;r.setXYZW(E,M.x,M.y,M.z,P)}for(let E=0,R=i.count;E<R;++E)c[E]&&I(E);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new q(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let u=0,f=i.count;u<f;u++)i.setXYZ(u,0,0,0);let n=new y,s=new y,r=new y,a=new y,o=new y,c=new y,l=new y,h=new y;if(t)for(let u=0,f=t.count;u<f;u+=3){let p=t.getX(u+0),m=t.getX(u+1),g=t.getX(u+2);n.fromBufferAttribute(e,p),s.fromBufferAttribute(e,m),r.fromBufferAttribute(e,g),l.subVectors(r,s),h.subVectors(n,s),l.cross(h),a.fromBufferAttribute(i,p),o.fromBufferAttribute(i,m),c.fromBufferAttribute(i,g),a.add(l),o.add(l),c.add(l),i.setXYZ(p,a.x,a.y,a.z),i.setXYZ(m,o.x,o.y,o.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let u=0,f=e.count;u<f;u+=3)n.fromBufferAttribute(e,u+0),s.fromBufferAttribute(e,u+1),r.fromBufferAttribute(e,u+2),l.subVectors(r,s),h.subVectors(n,s),l.cross(h),i.setXYZ(u+0,l.x,l.y,l.z),i.setXYZ(u+1,l.x,l.y,l.z),i.setXYZ(u+2,l.x,l.y,l.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)nt.fromBufferAttribute(t,e),nt.normalize(),t.setXYZ(e,nt.x,nt.y,nt.z)}toNonIndexed(){function t(a,o){let c=a.array,l=a.itemSize,h=a.normalized,u=new c.constructor(o.length*l),f=0,p=0;for(let m=0,g=o.length;m<g;m++){a.isInterleavedBufferAttribute?f=o[m]*a.data.stride+a.offset:f=o[m]*l;for(let x=0;x<l;x++)u[p++]=c[f++]}return new q(u,l,h)}if(this.index===null)return Q("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new d,i=this.index.array,n=this.attributes;for(let a in n){let o=n[a],c=t(o,i);e.setAttribute(a,c)}let s=this.morphAttributes;for(let a in s){let o=[],c=s[a];for(let l=0,h=c.length;l<h;l++){let u=c[l],f=t(u,i);o.push(f)}e.morphAttributes[a]=o}e.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;for(let a=0,o=r.length;a<o;a++){let c=r[a];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let o=this.parameters;for(let c in o)o[c]!==void 0&&(t[c]=o[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let o in i){let c=i[o];t.data.attributes[o]=c.toJSON(t.data)}let n={},s=!1;for(let o in this.morphAttributes){let c=this.morphAttributes[o],l=[];for(let h=0,u=c.length;h<u;h++){let f=c[h];l.push(f.toJSON(t.data))}l.length>0&&(n[o]=l,s=!0)}s&&(t.data.morphAttributes=n,t.data.morphTargetsRelative=this.morphTargetsRelative);let r=this.groups;r.length>0&&(t.data.groups=JSON.parse(JSON.stringify(r)));let a=this.boundingSphere;return a!==null&&(t.data.boundingSphere=a.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let n=t.attributes;for(let c in n){let l=n[c];this.setAttribute(c,l.clone(e))}let s=t.morphAttributes;for(let c in s){let l=[],h=s[c];for(let u=0,f=h.length;u<f;u++)l.push(h[u].clone(e));this.morphAttributes[c]=l}this.morphTargetsRelative=t.morphTargetsRelative;let r=t.groups;for(let c=0,l=r.length;c<l;c++){let h=r[c];this.addGroup(h.start,h.count,h.materialIndex)}let a=t.boundingBox;a!==null&&(this.boundingBox=a.clone());let o=t.boundingSphere;return o!==null&&(this.boundingSphere=o.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},ji=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=As,this.updateRanges=[],this.version=0,this.uuid=he()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,i){t*=this.stride,i*=e.stride;for(let n=0,s=this.stride;n<s;n++)this.array[t+n]=e.array[i+n];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=$s(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);let i=new this.array.constructor(t.arrayBuffers[e]),n=new this.constructor(i,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=$s(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let i={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return i.usage=this.usage,i}};function $s(d){return d.buffer._uuid===void 0&&(d.buffer._uuid=he()),d.byteOffset===0&&d.byteLength===d.buffer.byteLength?d.buffer._uuid:d.buffer._uuid+":"+d.byteOffset+":"+d.byteLength}var lt=new y,Qe=class d{constructor(t,e,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=i,this.normalized=n,this._normalizationScale=t!==void 0?pn(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,i=this.data.count;e<i;e++)lt.fromBufferAttribute(this,e),lt.applyMatrix4(t),this.setXYZ(e,lt.x,lt.y,lt.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)lt.fromBufferAttribute(this,e),lt.applyNormalMatrix(t),this.setXYZ(e,lt.x,lt.y,lt.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)lt.fromBufferAttribute(this,e),lt.transformDirection(t),this.setXYZ(e,lt.x,lt.y,lt.z);return this}getComponent(t,e){let i=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.data.array[t*this.data.stride+this.offset+e]=i,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.data.array[t+0]=e,this.data.array[t+1]=i,this}setXYZ(t,e,i,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this}setXYZW(t,e,i,n,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),s=this._normalize(s)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this.data.array[t+3]=s,this}clone(t){if(t===void 0){fs("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[n+s])}return new q(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new d(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){fs("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[n+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Tr(t,this.data.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Ar(t,this.data.array)}},Yn=new y,ia=new y,na=new B,Qi=class{constructor(t=new y(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,n){return this.normal.set(t,e,i),this.constant=n,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let n=Yn.subVectors(i,e).cross(ia.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(n,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let n=t.delta(Yn),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let r=-(t.start.dot(this.normal)+this.constant)/s;return i===!0&&(r<0||r>1)?null:e.copy(t.start).addScaledVector(n,r)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||na.getNormalMatrix(t),n=this.coplanarPoint(Yn).applyMatrix4(t),s=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(s),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},sa=0,jt=class extends Kt{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:sa++}),this.uuid=he(),this.name="",this.type="Material",this.blending=ce,this.side=xs,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=mr,this.blendDst=gr,this.blendEquation=pr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new k(0,0,0),this.blendAlpha=0,this.depthFunc=Wi,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Er,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Gi,this.stencilZFail=Gi,this.stencilZPass=Gi,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){Q(`Material: parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Q(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(s=>s.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function n(s){let r=[];for(let a in s){let o=s[a];delete o.metadata,r.push(o)}return r}if(e){let s=n(t.textures),r=n(t.images);s.length>0&&(i.textures=s),r.length>0&&(i.images=r)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new k().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new Qi().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new X().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new X().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let n=e.length;i=new Array(n);for(let s=0;s!==n;++s)i[s]=e[s].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Le=class extends jt{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new k(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},be,Ye=new y,Ee=new y,we=new y,Te=new X,Ze=new X,Cr=new ct,Mi=new y,Je=new y,bi=new y,js=new X,Zn=new X,Qs=new X,ti=class extends Mt{constructor(t=new Le){if(super(),this.isSprite=!0,this.type="Sprite",be===void 0){be=new tt;let e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),i=new ji(e,5);be.setIndex([0,1,2,0,2,3]),be.setAttribute("position",new Qe(i,3,0,!1)),be.setAttribute("uv",new Qe(i,2,3,!1))}this.geometry=be,this.material=t,this.center=new X(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&K('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Ee.setFromMatrixScale(this.matrixWorld),Cr.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),we.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Ee.multiplyScalar(-we.z);let i=this.material.rotation,n,s;i!==0&&(s=Math.cos(i),n=Math.sin(i));let r=this.center;Ei(Mi.set(-.5,-.5,0),we,r,Ee,n,s),Ei(Je.set(.5,-.5,0),we,r,Ee,n,s),Ei(bi.set(.5,.5,0),we,r,Ee,n,s),js.set(0,0),Zn.set(1,0),Qs.set(1,1);let a=t.ray.intersectTriangle(Mi,Je,bi,!1,Ye);if(a===null&&(Ei(Je.set(-.5,.5,0),we,r,Ee,n,s),Zn.set(0,1),a=t.ray.intersectTriangle(Mi,bi,Je,!1,Ye),a===null))return;let o=t.ray.origin.distanceTo(Ye);o<t.near||o>t.far||e.push({distance:o,point:Ye.clone(),uv:Ut.getInterpolation(Ye,Mi,Je,bi,js,Zn,Qs,new X),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this}toJSON(t){let e=super.toJSON(t);return e.object.center=this.center.toArray(),e}};function Ei(d,t,e,i,n,s){Te.subVectors(d,e).addScalar(.5).multiply(i),n!==void 0?(Ze.x=s*Te.x-n*Te.y,Ze.y=n*Te.x+s*Te.y):Ze.copy(Te),d.copy(t),d.x+=Ze.x,d.y+=Ze.y,d.applyMatrix4(Cr)}var Ft=new y,Jn=new y,wi=new y,Ti=new y,Ne=class{constructor(t=new y,e=new y(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,Ft)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=Ft.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(Ft.copy(this.origin).addScaledVector(this.direction,e),Ft.distanceToSquared(t))}distanceSqToSegment(t,e,i,n){Jn.copy(t).add(e).multiplyScalar(.5),wi.copy(e).sub(t).normalize(),Ti.copy(this.origin).sub(Jn);let s=t.distanceTo(e)*.5,r=-this.direction.dot(wi),a=Ti.dot(this.direction),o=-Ti.dot(wi),c=Ti.lengthSq(),l=Math.abs(1-r*r),h,u,f,p;if(l>0)if(h=r*o-a,u=r*a-o,p=s*l,h>=0)if(u>=-p)if(u<=p){let m=1/l;h*=m,u*=m,f=h*(h+r*u+2*a)+u*(r*h+u+2*o)+c}else u=s,h=Math.max(0,-(r*u+a)),f=-h*h+u*(u+2*o)+c;else u=-s,h=Math.max(0,-(r*u+a)),f=-h*h+u*(u+2*o)+c;else u<=-p?(h=Math.max(0,-(-r*s+a)),u=h>0?-s:Math.min(Math.max(-s,-o),s),f=-h*h+u*(u+2*o)+c):u<=p?(h=0,u=Math.min(Math.max(-s,-o),s),f=u*(u+2*o)+c):(h=Math.max(0,-(r*s+a)),u=h>0?s:Math.min(Math.max(-s,-o),s),f=-h*h+u*(u+2*o)+c);else u=r>0?-s:s,h=Math.max(0,-(r*u+a)),f=-h*h+u*(u+2*o)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,h),n&&n.copy(Jn).addScaledVector(wi,u),f}intersectSphere(t,e){if(t.radius<0)return null;Ft.subVectors(t.center,this.origin);let i=Ft.dot(this.direction),n=Ft.dot(Ft)-i*i,s=t.radius*t.radius;if(n>s)return null;let r=Math.sqrt(s-n),a=i-r,o=i+r;return o<0?null:a<0?this.at(o,e):this.at(a,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,n,s,r,a,o,c=1/this.direction.x,l=1/this.direction.y,h=1/this.direction.z,u=this.origin;return c>=0?(i=(t.min.x-u.x)*c,n=(t.max.x-u.x)*c):(i=(t.max.x-u.x)*c,n=(t.min.x-u.x)*c),l>=0?(s=(t.min.y-u.y)*l,r=(t.max.y-u.y)*l):(s=(t.max.y-u.y)*l,r=(t.min.y-u.y)*l),i>r||s>n||((s>i||isNaN(i))&&(i=s),(r<n||isNaN(n))&&(n=r),h>=0?(a=(t.min.z-u.z)*h,o=(t.max.z-u.z)*h):(a=(t.max.z-u.z)*h,o=(t.min.z-u.z)*h),i>o||a>n)||((a>i||i!==i)&&(i=a),(o<n||n!==n)&&(n=o),n<0)?null:this.at(i>=0?i:n,e)}intersectsBox(t){return this.intersectBox(t,Ft)!==null}intersectTriangle(t,e,i,n,s){let r=this.origin,a=this.direction,o=a.x,c=a.y,l=a.z,h=t.x-r.x,u=t.y-r.y,f=t.z-r.z,p=e.x-r.x,m=e.y-r.y,g=e.z-r.z,x=i.x-r.x,v=i.y-r.y,S=i.z-r.z,M=Math.abs(o),b=Math.abs(c),T=Math.abs(l),A,I,E,R,D,P,w,_,L,G,U,F;if(M>=b&&M>=T?(E=o,P=h,L=p,F=x,o>=0?(A=c,I=l,R=u,D=f,w=m,_=g,G=v,U=S):(A=l,I=c,R=f,D=u,w=g,_=m,G=S,U=v)):b>=T?(E=c,P=u,L=m,F=v,c>=0?(A=l,I=o,R=f,D=h,w=g,_=p,G=S,U=x):(A=o,I=l,R=h,D=f,w=p,_=g,G=x,U=S)):(E=l,P=f,L=g,F=S,l>=0?(A=o,I=c,R=h,D=u,w=p,_=m,G=x,U=v):(A=c,I=o,R=u,D=h,w=m,_=p,G=v,U=x)),E===0)return null;let W=A/E,Z=I/E,$=1/E,bt=R-W*P,Pt=D-Z*P,Ht=w-W*L,Wt=_-Z*L,de=G-W*F,pi=U-Z*F,Ct=de*Wt-pi*Ht,yt=bt*pi-Pt*de,ie=Ht*Pt-Wt*bt;if(n){if(Ct<0||yt<0||ie<0)return null}else if((Ct<0||yt<0||ie<0)&&(Ct>0||yt>0||ie>0))return null;let Ge=Ct+yt+ie;if(Ge===0)return null;let Ve=$*(Ct*P+yt*L+ie*F);return(Ge>0?Ve<0:Ve>0)?null:this.at(Ve/Ge,s)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Be=class extends jt{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new k(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new De,this.combine=ys,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},tr=new ct,re=new Ne,Ai=new j,er=new y,Ri=new y,Ci=new y,Ii=new y,Kn=new y,Pi=new y,ir=new y,Di=new y,ut=class extends Mt{constructor(t=new tt,e=new Be){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=n.length;s<r;s++){let a=n[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}getVertexPosition(t,e){let i=this.geometry,n=i.attributes.position,s=i.morphAttributes.position,r=i.morphTargetsRelative;e.fromBufferAttribute(n,t);let a=this.morphTargetInfluences;if(s&&a){Pi.set(0,0,0);for(let o=0,c=s.length;o<c;o++){let l=a[o],h=s[o];l!==0&&(Kn.fromBufferAttribute(h,t),r?Pi.addScaledVector(Kn,l):Pi.addScaledVector(Kn.sub(e),l))}e.add(Pi)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.material,s=this.matrixWorld;n!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Ai.copy(i.boundingSphere),Ai.applyMatrix4(s),re.copy(t.ray).recast(t.near),!(Ai.containsPoint(re.origin)===!1&&(re.intersectSphere(Ai,er)===null||re.origin.distanceToSquared(er)>(t.far-t.near)**2))&&(tr.copy(s).invert(),re.copy(t.ray).applyMatrix4(tr),!(i.boundingBox!==null&&re.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,re)))}_computeIntersections(t,e,i){let n,s=this.geometry,r=this.material,a=s.index,o=s.attributes.position,c=s.attributes.uv,l=s.attributes.uv1,h=s.attributes.normal,u=s.groups,f=s.drawRange;if(a!==null)if(Array.isArray(r))for(let p=0,m=u.length;p<m;p++){let g=u[p],x=r[g.materialIndex],v=Math.max(g.start,f.start),S=Math.min(a.count,Math.min(g.start+g.count,f.start+f.count));for(let M=v,b=S;M<b;M+=3){let T=a.getX(M),A=a.getX(M+1),I=a.getX(M+2);n=Li(this,x,t,i,c,l,h,T,A,I),n&&(n.faceIndex=Math.floor(M/3),n.face.materialIndex=g.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),m=Math.min(a.count,f.start+f.count);for(let g=p,x=m;g<x;g+=3){let v=a.getX(g),S=a.getX(g+1),M=a.getX(g+2);n=Li(this,r,t,i,c,l,h,v,S,M),n&&(n.faceIndex=Math.floor(g/3),e.push(n))}}else if(o!==void 0)if(Array.isArray(r))for(let p=0,m=u.length;p<m;p++){let g=u[p],x=r[g.materialIndex],v=Math.max(g.start,f.start),S=Math.min(o.count,Math.min(g.start+g.count,f.start+f.count));for(let M=v,b=S;M<b;M+=3){let T=M,A=M+1,I=M+2;n=Li(this,x,t,i,c,l,h,T,A,I),n&&(n.faceIndex=Math.floor(M/3),n.face.materialIndex=g.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),m=Math.min(o.count,f.start+f.count);for(let g=p,x=m;g<x;g+=3){let v=g,S=g+1,M=g+2;n=Li(this,r,t,i,c,l,h,v,S,M),n&&(n.faceIndex=Math.floor(g/3),e.push(n))}}}};function ra(d,t,e,i,n,s,r,a){let o;if(t.side===fr?o=i.intersectTriangle(r,s,n,!0,a):o=i.intersectTriangle(n,s,r,t.side===xs,a),o===null)return null;Di.copy(a),Di.applyMatrix4(d.matrixWorld);let c=e.ray.origin.distanceTo(Di);return c<e.near||c>e.far?null:{distance:c,point:Di.clone(),object:d}}function Li(d,t,e,i,n,s,r,a,o,c){d.getVertexPosition(a,Ri),d.getVertexPosition(o,Ci),d.getVertexPosition(c,Ii);let l=ra(d,t,e,i,Ri,Ci,Ii,ir);if(l){let h=new y;Ut.getBarycoord(ir,Ri,Ci,Ii,h),n&&(l.uv=Ut.getInterpolatedAttribute(n,a,o,c,h,new X)),s&&(l.uv1=Ut.getInterpolatedAttribute(s,a,o,c,h,new X)),r&&(l.normal=Ut.getInterpolatedAttribute(r,a,o,c,h,new y),l.normal.dot(i.direction)>0&&l.normal.multiplyScalar(-1));let u={a,b:o,c,normal:new y,materialIndex:0};Ut.getNormal(Ri,Ci,Ii,u.normal),l.face=u,l.barycoord=h}return l}var Fe=class extends q{constructor(t,e,i,n=1){super(t,e,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=n}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}};var Ue=class extends jt{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new k(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},tn=new y,en=new y,nr=new ct,Ke=new Ne,Ni=new j,$n=new y,sr=new y,nn=class extends Mt{constructor(t=new tt,e=new Ue){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[0];for(let n=1,s=e.count;n<s;n++)tn.fromBufferAttribute(e,n-1),en.fromBufferAttribute(e,n),i[n]=i[n-1],i[n]+=tn.distanceTo(en);t.setAttribute("lineDistance",new it(i,1))}else Q("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,s=t.params.Line.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Ni.copy(i.boundingSphere),Ni.applyMatrix4(n),Ni.radius+=s,t.ray.intersectsSphere(Ni)===!1)return;nr.copy(n).invert(),Ke.copy(t.ray).applyMatrix4(nr);let a=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=a*a,c=this.isLineSegments?2:1,l=i.index,u=i.attributes.position;if(l!==null){let f=Math.max(0,r.start),p=Math.min(l.count,r.start+r.count);for(let m=f,g=p-1;m<g;m+=c){let x=l.getX(m),v=l.getX(m+1),S=Bi(this,t,Ke,o,x,v,m);S&&e.push(S)}if(this.isLineLoop){let m=l.getX(p-1),g=l.getX(f),x=Bi(this,t,Ke,o,m,g,p-1);x&&e.push(x)}}else{let f=Math.max(0,r.start),p=Math.min(u.count,r.start+r.count);for(let m=f,g=p-1;m<g;m+=c){let x=Bi(this,t,Ke,o,m,m+1,m);x&&e.push(x)}if(this.isLineLoop){let m=Bi(this,t,Ke,o,p-1,f,p-1);m&&e.push(m)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=n.length;s<r;s++){let a=n[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}};function Bi(d,t,e,i,n,s,r){let a=d.geometry.attributes.position;if(tn.fromBufferAttribute(a,n),en.fromBufferAttribute(a,s),e.distanceSqToSegment(tn,en,$n,sr)>i)return;$n.applyMatrix4(d.matrixWorld);let c=t.ray.origin.distanceTo($n);if(!(c<t.near||c>t.far))return{distance:c,point:sr.clone().applyMatrix4(d.matrixWorld),index:r,face:null,faceIndex:null,barycoord:null,object:d}}var ei=class extends nn{constructor(t,e){super(t,e),this.isLineLoop=!0,this.type="LineLoop"}},Oe=class extends jt{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new k(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},rr=new ct,ps=new Ne,Fi=new j,Ui=new y,le=class extends Mt{constructor(t=new tt,e=new Oe){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,s=t.params.Points.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Fi.copy(i.boundingSphere),Fi.applyMatrix4(n),Fi.radius+=s,t.ray.intersectsSphere(Fi)===!1)return;rr.copy(n).invert(),ps.copy(t.ray).applyMatrix4(rr);let a=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=a*a,c=i.index,h=i.attributes.position;if(c!==null){let u=Math.max(0,r.start),f=Math.min(c.count,r.start+r.count);for(let p=u,m=f;p<m;p++){let g=c.getX(p);Ui.fromBufferAttribute(h,g),ar(Ui,g,o,n,t,e,this)}}else{let u=Math.max(0,r.start),f=Math.min(h.count,r.start+r.count);for(let p=u,m=f;p<m;p++)Ui.fromBufferAttribute(h,p),ar(Ui,p,o,n,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=n.length;s<r;s++){let a=n[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=s}}}}};function ar(d,t,e,i,n,s,r){let a=ps.distanceSqToPoint(d);if(a<e){let o=new y;ps.closestPointToPoint(d,o),o.applyMatrix4(i);let c=n.ray.origin.distanceTo(o);if(c<n.near||c>n.far)return;s.push({distance:c,distanceToRay:Math.sqrt(a),point:o,index:t,face:null,faceIndex:null,barycoord:null,object:r})}}var ii=class d extends tt{constructor(t=1,e=32,i=16,n=0,s=Math.PI*2,r=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:n,phiLength:s,thetaStart:r,thetaLength:a},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let o=Math.min(r+a,Math.PI),c=0,l=[],h=new y,u=new y,f=[],p=[],m=[],g=[];for(let x=0;x<=i;x++){let v=[],S=x/i,M=r+S*a,b=t*Math.cos(M),T=Math.sqrt(t*t-b*b),A=0;x===0&&r===0?A=.5/e:x===i&&o===Math.PI&&(A=-.5/e);for(let I=0;I<=e;I++){let E=I/e,R=n+E*s;h.x=-T*Math.cos(R),h.y=b,h.z=T*Math.sin(R),p.push(h.x,h.y,h.z),u.copy(h).normalize(),m.push(u.x,u.y,u.z),g.push(E+A,1-S),v.push(c++)}l.push(v)}for(let x=0;x<i;x++)for(let v=0;v<e;v++){let S=l[x][v+1],M=l[x][v],b=l[x+1][v],T=l[x+1][v+1];(x!==0||r>0)&&f.push(S,M,T),(x!==i-1||o<Math.PI)&&f.push(M,b,T)}this.setIndex(f),this.setAttribute("position",new it(p,3)),this.setAttribute("normal",new it(m,3)),this.setAttribute("uv",new it(g,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new d(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};function Rs(d){let t={};for(let e in d){t[e]={};for(let i in d[e]){let n=d[e][i];if(or(n))n.isRenderTargetTexture?(Q("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone();else if(Array.isArray(n))if(or(n[0])){let s=[];for(let r=0,a=n.length;r<a;r++)s[r]=n[r].clone();t[e][i]=s}else t[e][i]=n.slice();else t[e][i]=n}}return t}function dt(d){let t={};for(let e=0;e<d.length;e++){let i=Rs(d[e]);for(let n in i)t[n]=i[n]}return t}function or(d){return d&&(d.isColor||d.isMatrix3||d.isMatrix4||d.isVector2||d.isVector3||d.isVector4||d.isTexture||d.isQuaternion)}function aa(d){let t=[];for(let e=0;e<d.length;e++)t.push(d[e].clone());return t}var oa=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,la=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,gt=class extends jt{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=oa,this.fragmentShader=la,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Rs(t.uniforms),this.uniformsGroups=aa(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?e.uniforms[n]={type:"t",value:r.toJSON(t).uuid}:r&&r.isColor?e.uniforms[n]={type:"c",value:r.getHex()}:r&&r.isVector2?e.uniforms[n]={type:"v2",value:r.toArray()}:r&&r.isVector3?e.uniforms[n]={type:"v3",value:r.toArray()}:r&&r.isVector4?e.uniforms[n]={type:"v4",value:r.toArray()}:r&&r.isMatrix3?e.uniforms[n]={type:"m3",value:r.toArray()}:r&&r.isMatrix4?e.uniforms[n]={type:"m4",value:r.toArray()}:e.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let n=t.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=e[n.value]||null;break;case"c":this.uniforms[i].value=new k().setHex(n.value);break;case"v2":this.uniforms[i].value=new X().fromArray(n.value);break;case"v3":this.uniforms[i].value=new y().fromArray(n.value);break;case"v4":this.uniforms[i].value=new oe().fromArray(n.value);break;case"m3":this.uniforms[i].value=new B().fromArray(n.value);break;case"m4":this.uniforms[i].value=new ct().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}};function Ae(d,t){return!d||d.constructor===t?d:typeof t.BYTES_PER_ELEMENT=="number"?new t(d):Array.prototype.slice.call(d)}function Oi(d){return d!==void 0&&d.inTangents!==void 0&&d.outTangents!==void 0}var Qt=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],s=e[i-1];i:{t:{let r;e:{n:if(!(t<n)){for(let a=i+2;;){if(n===void 0){if(t<s)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===a)break;if(s=n,n=e[++i],t<n)break t}r=e.length;break e}if(!(t>=s)){let a=e[1];t<a&&(i=2,s=a);for(let o=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===o)break;if(n=s,s=e[--i-1],t>=s)break t}r=i,i=0;break e}break i}for(;i<r;){let a=i+r>>>1;t<e[a]?r=a:i=a+1}if(n=e[i],s=e[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,n)}return this.interpolate_(i,s,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,s=t*n;for(let r=0;r!==n;++r)e[r]=i[s+r];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},sn=class extends Qt{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:os,endingEnd:os}}intervalChanged_(t,e,i){let n=this.parameterPositions,s=t-2,r=t+1,a=n[s],o=n[r];if(a===void 0)switch(this.getSettings_().endingStart){case ls:s=t,a=2*e-i;break;case cs:s=n.length-2,a=e+n[s]-n[s+1];break;default:s=t,a=i}if(o===void 0)switch(this.getSettings_().endingEnd){case ls:r=t,o=2*i-e;break;case cs:r=1,o=i+n[1]-n[0];break;default:r=t-1,o=e}let c=(i-e)*.5,l=this.valueSize;this._weightPrev=c/(e-a),this._weightNext=c/(o-i),this._offsetPrev=s*l,this._offsetNext=r*l}interpolate_(t,e,i,n){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,c=o-a,l=this._offsetPrev,h=this._offsetNext,u=this._weightPrev,f=this._weightNext,p=(i-e)/(n-e),m=p*p,g=m*p,x=-u*g+2*u*m-u*p,v=(1+u)*g+(-1.5-2*u)*m+(-.5+u)*p+1,S=(-1-f)*g+(1.5+f)*m+.5*p,M=f*g-f*m;for(let b=0;b!==a;++b)s[b]=x*r[l+b]+v*r[c+b]+S*r[o+b]+M*r[h+b];return s}},rn=class extends Qt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,c=o-a,l=(i-e)/(n-e),h=1-l;for(let u=0;u!==a;++u)s[u]=r[c+u]*h+r[o+u]*l;return s}},an=class extends Qt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},on=class extends Qt{interpolate_(t,e,i,n){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=t*a,c=o-a,l=this.inTangents,h=this.outTangents;if(!l||!h){let p=(i-e)/(n-e),m=1-p;for(let g=0;g!==a;++g)s[g]=r[c+g]*m+r[o+g]*p;return s}let u=a*2,f=t-1;for(let p=0;p!==a;++p){let m=r[c+p],g=r[o+p],x=f*u+p*2,v=h[x],S=h[x+1],M=t*u+p*2,b=l[M],T=l[M+1],A=ha(i,e,v,b,n);s[p]=Ir(A,m,S,T,g)}return s}};function Ir(d,t,e,i,n){let s=1-d;return s*s*s*t+3*s*s*d*e+3*s*d*d*i+d*d*d*n}function ca(d,t,e,i,n){let s=1-d;return 3*s*s*(e-t)+6*s*d*(i-e)+3*d*d*(n-i)}function ha(d,t,e,i,n){let s=(d-t)/(n-t);for(let r=0;r<8;r++){let a=Ir(s,t,e,i,n)-d;if(Math.abs(a)<1e-10)break;let o=ca(s,t,e,i,n);if(Math.abs(o)<1e-10)break;s=Math.max(0,Math.min(1,s-a/o))}return s}var xt=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Ae(e,this.TimeBufferType),this.values=Ae(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Ae(t.times,Array),values:Ae(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n),Oi(t.settings)&&(i.settings={inTangents:Ae(t.settings.inTangents,Array),outTangents:Ae(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new an(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new rn(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new sn(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new on(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case je:e=this.InterpolantFactoryMethodDiscrete;break;case Xi:e=this.InterpolantFactoryMethodLinear;break;case ki:e=this.InterpolantFactoryMethodSmooth;break;case as:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Q("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return je;case this.InterpolantFactoryMethodLinear:return Xi;case this.InterpolantFactoryMethodSmooth:return ki;case this.InterpolantFactoryMethodBezier:return as}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t;Oi(this.settings)&&(lr(this.settings.inTangents,t),lr(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t;Oi(this.settings)&&(cr(this.settings.inTangents,t),cr(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,n=i.length,s=0,r=n-1;for(;s!==n&&i[s]<t;)++s;for(;r!==-1&&i[r]>e;)--r;if(++r,s!==0||r!==n){s>=r&&(r=Math.max(r,1),s=r-1);let a=this.getValueSize();this.times=i.slice(s,r),this.values=this.values.slice(s*a,r*a)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(K("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,s=i.length;s===0&&(K("KeyframeTrack: Track is empty.",this),t=!1);let r=null;for(let a=0;a!==s;a++){let o=i[a];if(typeof o=="number"&&isNaN(o)){K("KeyframeTrack: Time is not a valid number.",this,a,o),t=!1;break}if(r!==null&&r>o){K("KeyframeTrack: Out of order keys.",this,a,o,r),t=!1;break}r=o}if(n!==void 0&&zr(n))for(let a=0,o=n.length;a!==o;++a){let c=n[a];if(isNaN(c)){K("KeyframeTrack: Value is not a valid number.",this,a,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===ki,s=t.length-1,r=1;for(let a=1;a<s;++a){let o=!1,c=t[a],l=t[a+1];if(c!==l&&(a!==1||c!==t[0]))if(n)o=!0;else{let h=a*i,u=h-i,f=h+i;for(let p=0;p!==i;++p){let m=e[h+p];if(m!==e[u+p]||m!==e[f+p]){o=!0;break}}}if(o){if(a!==r){t[r]=t[a];let h=a*i,u=r*i;for(let f=0;f!==i;++f)e[u+f]=e[h+f]}++r}}if(s>0){t[r]=t[s];for(let a=s*i,o=r*i,c=0;c!==i;++c)e[o+c]=e[a+c];++r}return r!==t.length?(this.times=t.slice(0,r),this.values=e.slice(0,r*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,n=new i(this.name,t,e);return n.createInterpolant=this.createInterpolant,Oi(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function lr(d,t){for(let e=0,i=d.length;e!==i;e+=2)d[e]+=t}function cr(d,t){for(let e=0,i=d.length;e!==i;e+=2)d[e]*=t}xt.prototype.ValueTypeName="";xt.prototype.TimeBufferType=Float32Array;xt.prototype.ValueBufferType=Float32Array;xt.prototype.DefaultInterpolation=Xi;var te=class extends xt{constructor(t,e,i){super(t,e,i)}};te.prototype.ValueTypeName="bool";te.prototype.ValueBufferType=Array;te.prototype.DefaultInterpolation=je;te.prototype.InterpolantFactoryMethodLinear=void 0;te.prototype.InterpolantFactoryMethodSmooth=void 0;var ln=class extends xt{constructor(t,e,i,n){super(t,e,i,n)}};ln.prototype.ValueTypeName="color";var cn=class extends xt{constructor(t,e,i,n){super(t,e,i,n)}};cn.prototype.ValueTypeName="number";var hn=class extends Qt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let s=this.resultBuffer,r=this.sampleValues,a=this.valueSize,o=(i-e)/(n-e),c=t*a;for(let l=c+a;c!==l;c+=4)kt.slerpFlat(s,0,r,c-a,r,c,o);return s}},ni=class extends xt{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new hn(this.times,this.values,this.getValueSize(),t)}};ni.prototype.ValueTypeName="quaternion";ni.prototype.InterpolantFactoryMethodSmooth=void 0;var ee=class extends xt{constructor(t,e,i){super(t,e,i)}};ee.prototype.ValueTypeName="string";ee.prototype.ValueBufferType=Array;ee.prototype.DefaultInterpolation=je;ee.prototype.InterpolantFactoryMethodLinear=void 0;ee.prototype.InterpolantFactoryMethodSmooth=void 0;var un=class extends xt{constructor(t,e,i,n){super(t,e,i,n)}};un.prototype.ValueTypeName="vector";var Hi={enabled:!1,files:{},add:function(d,t){this.enabled!==!1&&(hr(d)||(this.files[d]=t))},get:function(d){if(this.enabled!==!1&&!hr(d))return this.files[d]},remove:function(d){delete this.files[d]},clear:function(){this.files={}}};function hr(d){try{let t=d.slice(d.indexOf(":")+1);return new URL(t).protocol==="blob:"}catch{return!1}}var dn=class{constructor(t,e,i){let n=this,s=!1,r=0,a=0,o,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(l){a++,s===!1&&n.onStart!==void 0&&n.onStart(l,r,a),s=!0},this.itemEnd=function(l){r++,n.onProgress!==void 0&&n.onProgress(l,r,a),r===a&&(s=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(l){n.onError!==void 0&&n.onError(l)},this.resolveURL=function(l){return l=l.normalize("NFC"),o?o(l):l},this.setURLModifier=function(l){return o=l,this},this.addHandler=function(l,h){return c.push(l,h),this},this.removeHandler=function(l){let h=c.indexOf(l);return h!==-1&&c.splice(h,2),this},this.getHandler=function(l){for(let h=0,u=c.length;h<u;h+=2){let f=c[h],p=c[h+1];if(f.global&&(f.lastIndex=0),f.test(l))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Pr=new dn,ke=class{constructor(t){this.manager=t!==void 0?t:Pr,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,s){i.load(t,n,e,s)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};ke.DEFAULT_MATERIAL_NAME="__DEFAULT";var Re=new WeakMap,fn=class extends ke{constructor(t){super(t)}load(t,e,i,n){this.path!==void 0&&(t=this.path+t),t=this.manager.resolveURL(t);let s=this,r=Hi.get(`image:${t}`);if(r!==void 0){if(r.complete===!0)s.manager.itemStart(t),setTimeout(function(){e&&e(r),s.manager.itemEnd(t)},0);else{let h=Re.get(r);h===void 0&&(h=[],Re.set(r,h)),h.push({onLoad:e,onError:n})}return r}let a=qi("img");function o(){l(),e&&e(this);let h=Re.get(this)||[];for(let u=0;u<h.length;u++){let f=h[u];f.onLoad&&f.onLoad(this)}Re.delete(this),s.manager.itemEnd(t)}function c(h){l(),n&&n(h),Hi.remove(`image:${t}`);let u=Re.get(this)||[];for(let f=0;f<u.length;f++){let p=u[f];p.onError&&p.onError(h)}Re.delete(this),s.manager.itemError(t),s.manager.itemEnd(t)}function l(){a.removeEventListener("load",o,!1),a.removeEventListener("error",c,!1)}return a.addEventListener("load",o,!1),a.addEventListener("error",c,!1),t.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(a.crossOrigin=this.crossOrigin),Hi.add(`image:${t}`,a),s.manager.itemStart(t),a.fetchPriority=this.priority,a.src=t,a}};var si=class extends ke{constructor(t){super(t)}load(t,e,i,n){let s=new ae,r=new fn(this.manager);return r.setPriority(this.priority),r.setCache(this.cache),r.setCrossOrigin(this.crossOrigin),r.setPath(this.path),r.load(t,function(a){s.image=a,s.needsUpdate=!0,e!==void 0&&e(s)},i,n),s}};var ri=class extends tt{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var Cs="\\[\\]\\.:\\/",ua=new RegExp("["+Cs+"]","g"),Is="[^"+Cs+"]",da="[^"+Cs.replace("\\.","")+"]",fa=/((?:WC+[\/:])*)/.source.replace("WC",Is),pa=/(WCOD+)?/.source.replace("WCOD",da),ma=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Is),ga=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Is),xa=new RegExp("^"+fa+pa+ma+ga+"$"),ya=["material","materials","bones","map"],ms=class{constructor(t,e,i){let n=i||J.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,n)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,n=this._bindings[i];n!==void 0&&n.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let n=this._targetGroup.nCachedObjects_,s=i.length;n!==s;++n)i[n].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},J=class d{constructor(t,e,i){this.path=e,this.parsedPath=i||d.parseTrackName(e),this.node=d.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new d.Composite(t,e,i):new d(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(ua,"")}static parseTrackName(t){let e=xa.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let s=i.nodeName.substring(n+1);ya.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(s){for(let r=0;r<s.length;r++){let a=s[r];if(a.name===e||a.uuid===e)return a;let o=i(a.children);if(o)return o}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,s=e.propertyIndex;if(t||(t=d.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Q("PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){K("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){K("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){K("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let l=0;l<t.length;l++)if(t[l].name===c){c=l;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){K("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){K("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){K("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){K("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let r=t[n];if(r===void 0){let c=e.nodeName;K("PropertyBinding: Trying to update property for track: "+c+"."+n+" but it wasn't found.",t);return}let a=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?a=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let o=this.BindingType.Direct;if(s!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry){K("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){K("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[s]!==void 0&&(s=t.morphTargetDictionary[s])}o=this.BindingType.ArrayElement,this.resolvedProperty=r,this.propertyIndex=s}else r.fromArray!==void 0&&r.toArray!==void 0?(o=this.BindingType.HasFromToArray,this.resolvedProperty=r):Array.isArray(r)?(o=this.BindingType.EntireArray,this.resolvedProperty=r):this.propertyName=n;this.getValue=this.GetterByBindingType[o],this.setValue=this.SetterByBindingTypeAndVersioning[o][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};J.Composite=ms;J.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};J.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};J.prototype.GetterByBindingType=[J.prototype._getValue_direct,J.prototype._getValue_array,J.prototype._getValue_arrayElement,J.prototype._getValue_toArray];J.prototype.SetterByBindingTypeAndVersioning=[[J.prototype._setValue_direct,J.prototype._setValue_direct_setNeedsUpdate,J.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[J.prototype._setValue_array,J.prototype._setValue_array_setNeedsUpdate,J.prototype._setValue_array_setMatrixWorldNeedsUpdate],[J.prototype._setValue_arrayElement,J.prototype._setValue_arrayElement_setNeedsUpdate,J.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[J.prototype._setValue_fromArray,J.prototype._setValue_fromArray_setNeedsUpdate,J.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var gc=new Float32Array(1);var gs=class{static{this.prototype.isMatrix2=!0}constructor(t,e,i,n){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,n){let s=this.elements;return s[0]=t,s[2]=e,s[1]=i,s[3]=n,this}};typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));typeof window<"u"&&(window.__THREE__?Q("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="187");var _a=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Sa=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Ma=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,ba=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Ea=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,wa=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Ta=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Aa=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Ra=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Ca=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Ia=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Pa=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Da=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,La=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Na=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Ba=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Fa=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Ua=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Oa=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,ka=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,za=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Ga=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Va=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,Ha=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Wa=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,Xa=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,qa=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Ya=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Za=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Ja="gl_FragColor = linearToOutputTexel( gl_FragColor );",Ka=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,$a=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,ja=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Qa=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,to=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,eo=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,io=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,no=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,so=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,ro=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,ao=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,oo=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lo=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,co=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,ho=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,uo=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,fo=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,po=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,mo=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,go=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,xo=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,yo=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,vo=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,_o=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,So=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Mo=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,bo=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Eo=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,wo=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,To=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Ao=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Ro=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Co=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Io=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Po=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Do=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Lo=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,No=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Bo=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Fo=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Uo=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Oo=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,ko=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,zo=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Go=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Vo=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Ho=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Wo=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Xo=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,qo=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Yo=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Zo=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Jo=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,Ko=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,$o=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,jo=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Qo=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,tl=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,el=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,il=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,nl=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,sl=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,rl=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,al=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,ol=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,ll=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,cl=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,hl=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,ul=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,dl=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,fl=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,pl=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,ml=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,gl=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,xl=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,yl=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,vl=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,_l=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Sl=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ml=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,bl=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,El=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,wl=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Tl=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Al=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Rl=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Cl=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Il=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Pl=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Dl=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Ll=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Nl=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Bl=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Fl=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Ul=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ol=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,kl=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,zl=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Gl=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Vl=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Hl=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Wl=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Xl=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ql=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Yl=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Zl=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Jl=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Kl=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,$l=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,jl=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Ql=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,V={alphahash_fragment:_a,alphahash_pars_fragment:Sa,alphamap_fragment:Ma,alphamap_pars_fragment:ba,alphatest_fragment:Ea,alphatest_pars_fragment:wa,aomap_fragment:Ta,aomap_pars_fragment:Aa,batching_pars_vertex:Ra,batching_vertex:Ca,begin_vertex:Ia,beginnormal_vertex:Pa,bsdfs:Da,iridescence_fragment:La,bumpmap_pars_fragment:Na,clipping_planes_fragment:Ba,clipping_planes_pars_fragment:Fa,clipping_planes_pars_vertex:Ua,clipping_planes_vertex:Oa,color_fragment:ka,color_pars_fragment:za,color_pars_vertex:Ga,color_vertex:Va,common:Ha,defaultnormal_vertex:Wa,displacementmap_pars_vertex:Xa,displacementmap_vertex:qa,emissivemap_fragment:Ya,emissivemap_pars_fragment:Za,colorspace_fragment:Ja,colorspace_pars_fragment:Ka,envmap_fragment:$a,envmap_common_pars_fragment:ja,envmap_pars_fragment:Qa,envmap_pars_vertex:to,envmap_physical_pars_fragment:uo,envmap_vertex:eo,fog_vertex:io,fog_pars_vertex:no,fog_fragment:so,fog_pars_fragment:ro,gradientmap_pars_fragment:ao,lightmap_pars_fragment:oo,lights_lambert_fragment:lo,lights_lambert_pars_fragment:co,lights_pars_begin:ho,lights_toon_fragment:fo,lights_toon_pars_fragment:po,lights_phong_fragment:mo,lights_phong_pars_fragment:go,lights_physical_fragment:xo,lights_physical_pars_fragment:yo,lights_fragment_begin:vo,lights_fragment_maps:_o,lights_fragment_end:So,lightprobes_pars_fragment:Mo,logdepthbuf_fragment:bo,logdepthbuf_pars_fragment:Eo,logdepthbuf_pars_vertex:wo,logdepthbuf_vertex:To,map_fragment:Ao,map_pars_fragment:Ro,map_particle_fragment:Co,map_particle_pars_fragment:Io,metalnessmap_fragment:Po,metalnessmap_pars_fragment:Do,morphinstance_vertex:Lo,morphcolor_vertex:No,morphnormal_vertex:Bo,morphtarget_pars_vertex:Fo,morphtarget_vertex:Uo,normal_fragment_begin:Oo,normal_fragment_maps:ko,normal_pars_fragment:zo,normal_pars_vertex:Go,normal_vertex:Vo,normalmap_pars_fragment:Ho,clearcoat_normal_fragment_begin:Wo,clearcoat_normal_fragment_maps:Xo,clearcoat_pars_fragment:qo,iridescence_pars_fragment:Yo,opaque_fragment:Zo,packing:Jo,premultiplied_alpha_fragment:Ko,project_vertex:$o,dithering_fragment:jo,dithering_pars_fragment:Qo,roughnessmap_fragment:tl,roughnessmap_pars_fragment:el,shadowmap_pars_fragment:il,shadowmap_pars_vertex:nl,shadowmap_vertex:sl,shadowmask_pars_fragment:rl,skinbase_vertex:al,skinning_pars_vertex:ol,skinning_vertex:ll,skinnormal_vertex:cl,specularmap_fragment:hl,specularmap_pars_fragment:ul,tonemapping_fragment:dl,tonemapping_pars_fragment:fl,transmission_fragment:pl,transmission_pars_fragment:ml,uv_pars_fragment:gl,uv_pars_vertex:xl,uv_vertex:yl,worldpos_vertex:vl,background_vert:_l,background_frag:Sl,backgroundCube_vert:Ml,backgroundCube_frag:bl,cube_vert:El,cube_frag:wl,depth_vert:Tl,depth_frag:Al,distance_vert:Rl,distance_frag:Cl,equirect_vert:Il,equirect_frag:Pl,linedashed_vert:Dl,linedashed_frag:Ll,meshbasic_vert:Nl,meshbasic_frag:Bl,meshlambert_vert:Fl,meshlambert_frag:Ul,meshmatcap_vert:Ol,meshmatcap_frag:kl,meshnormal_vert:zl,meshnormal_frag:Gl,meshphong_vert:Vl,meshphong_frag:Hl,meshphysical_vert:Wl,meshphysical_frag:Xl,meshtoon_vert:ql,meshtoon_frag:Yl,points_vert:Zl,points_frag:Jl,shadow_vert:Kl,shadow_frag:$l,sprite_vert:jl,sprite_frag:Ql},C={common:{diffuse:{value:new k(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new B},alphaMap:{value:null},alphaMapTransform:{value:new B},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new B}},envmap:{envMap:{value:null},envMapRotation:{value:new B},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new B}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new B}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new B},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new B},normalScale:{value:new X(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new B},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new B}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new B}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new B}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new k(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new k(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new B},alphaTest:{value:0},uvTransform:{value:new B}},sprite:{diffuse:{value:new k(16777215)},opacity:{value:1},center:{value:new X(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new B},alphaMap:{value:null},alphaMapTransform:{value:new B},alphaTest:{value:0}}},Dr={basic:{uniforms:dt([C.common,C.specularmap,C.envmap,C.aomap,C.lightmap,C.fog]),vertexShader:V.meshbasic_vert,fragmentShader:V.meshbasic_frag},lambert:{uniforms:dt([C.common,C.specularmap,C.envmap,C.aomap,C.lightmap,C.emissivemap,C.bumpmap,C.normalmap,C.displacementmap,C.fog,C.lights,{emissive:{value:new k(0)},envMapIntensity:{value:1}}]),vertexShader:V.meshlambert_vert,fragmentShader:V.meshlambert_frag},phong:{uniforms:dt([C.common,C.specularmap,C.envmap,C.aomap,C.lightmap,C.emissivemap,C.bumpmap,C.normalmap,C.displacementmap,C.fog,C.lights,{emissive:{value:new k(0)},specular:{value:new k(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:V.meshphong_vert,fragmentShader:V.meshphong_frag},standard:{uniforms:dt([C.common,C.envmap,C.aomap,C.lightmap,C.emissivemap,C.bumpmap,C.normalmap,C.displacementmap,C.roughnessmap,C.metalnessmap,C.fog,C.lights,{emissive:{value:new k(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:V.meshphysical_vert,fragmentShader:V.meshphysical_frag},toon:{uniforms:dt([C.common,C.aomap,C.lightmap,C.emissivemap,C.bumpmap,C.normalmap,C.displacementmap,C.gradientmap,C.fog,C.lights,{emissive:{value:new k(0)}}]),vertexShader:V.meshtoon_vert,fragmentShader:V.meshtoon_frag},matcap:{uniforms:dt([C.common,C.bumpmap,C.normalmap,C.displacementmap,C.fog,{matcap:{value:null}}]),vertexShader:V.meshmatcap_vert,fragmentShader:V.meshmatcap_frag},points:{uniforms:dt([C.points,C.fog]),vertexShader:V.points_vert,fragmentShader:V.points_frag},dashed:{uniforms:dt([C.common,C.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:V.linedashed_vert,fragmentShader:V.linedashed_frag},depth:{uniforms:dt([C.common,C.displacementmap]),vertexShader:V.depth_vert,fragmentShader:V.depth_frag},normal:{uniforms:dt([C.common,C.bumpmap,C.normalmap,C.displacementmap,{opacity:{value:1}}]),vertexShader:V.meshnormal_vert,fragmentShader:V.meshnormal_frag},sprite:{uniforms:dt([C.sprite,C.fog]),vertexShader:V.sprite_vert,fragmentShader:V.sprite_frag},background:{uniforms:{uvTransform:{value:new B},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:V.background_vert,fragmentShader:V.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new B}},vertexShader:V.backgroundCube_vert,fragmentShader:V.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:V.cube_vert,fragmentShader:V.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:V.equirect_vert,fragmentShader:V.equirect_frag},distance:{uniforms:dt([C.common,C.displacementmap,{referencePosition:{value:new y},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:V.distance_vert,fragmentShader:V.distance_frag},shadow:{uniforms:dt([C.lights,C.fog,{color:{value:new k(0)},opacity:{value:1}}]),vertexShader:V.shadow_vert,fragmentShader:V.shadow_frag}};Dr.physical={uniforms:dt([Dr.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new B},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new B},clearcoatNormalScale:{value:new X(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new B},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new B},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new B},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new B},sheen:{value:0},sheenColor:{value:new k(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new B},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new B},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new B},transmissionSamplerSize:{value:new X},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new B},attenuationDistance:{value:0},attenuationColor:{value:new k(0)},specularColor:{value:new k(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new B},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new B},anisotropyVector:{value:new X},anisotropyMap:{value:null},anisotropyMapTransform:{value:new B}}]),vertexShader:V.meshphysical_vert,fragmentShader:V.meshphysical_frag};var tc=new B;tc.set(-1,0,0,0,1,0,0,0,1);var dm={[vs]:"LINEAR_TONE_MAPPING",[_s]:"REINHARD_TONE_MAPPING",[Ss]:"CINEON_TONE_MAPPING",[Ms]:"ACES_FILMIC_TONE_MAPPING",[Es]:"AGX_TONE_MAPPING",[ws]:"NEUTRAL_TONE_MAPPING",[bs]:"CUSTOM_TONE_MAPPING"};var fm=new Float32Array(16),pm=new Float32Array(9),mm=new Float32Array(4);var gm={[vs]:"Linear",[_s]:"Reinhard",[Ss]:"Cineon",[Ms]:"ACESFilmic",[Es]:"AgX",[ws]:"Neutral",[bs]:"Custom"};var xm={[ur]:"SHADOWMAP_TYPE_PCF",[dr]:"SHADOWMAP_TYPE_VSM"};var ym={[vr]:"ENVMAP_MODE_REFRACTION"};var vm={[ys]:"ENVMAP_BLENDING_MULTIPLY",[xr]:"ENVMAP_BLENDING_MIX",[yr]:"ENVMAP_BLENDING_ADD"};var ec=new B;ec.set(-1,0,0,0,1,0,0,0,1);var _m=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]);var mn=class{constructor(t={}){this.object3D=t.object3D||new ht,this.state=N.IDLE,this.playing=!1,this.elapsed=0,this.elapsedRealTime=0,this.loop=t.loop??!1,this.playbackRate=t.playbackRate??1,this.spawnSpeed=t.spawnSpeed??1,this.object3D.visible=!1}play(){return this.state===N.FINISHED&&this.restart(),this.state===N.IDLE&&(this.state=N.GATHERING,this.elapsed=0),this.playing=!0,this.object3D.visible=!0,this}pause(){return this.playing=!1,this}stop(){return this.playing=!1,this.state=N.IDLE,this.elapsed=0,this.elapsedRealTime=0,this.object3D.visible=!1,this.resetEffect?.(),this}restart(){return this.stop(),this.play()}update(t){if(!this.playing)return;let e=Math.max(0,Math.min(t,.1));this.elapsedRealTime+=e;let i=e*this.playbackRate*this.spawnSpeed;this.elapsed+=i,this.updateLifecycle(i),this.updateEffect?.(i,this.elapsed)}updateLifecycle(t){}dispose(){this.playing=!1,this.object3D.traverse(t=>{t.geometry?.dispose(),t.material&&(Array.isArray(t.material)?t.material:[t.material]).forEach(i=>i.dispose())}),this.object3D.clear()}};var li=new Map,ci=new Map,ic=d=>d.startsWith("data:")?"embedded texture":d.split("/").pop();function gn(d,{repeat:t=!1,name:e=ic(d),component:i="",colorSpace:n=oi}={}){if(li.has(d)){let h=ci.get(d);return h.references++,i&&!h.components.includes(i)&&h.components.push(i),li.get(d)}let s=new si,r,a,o=new Promise((h,u)=>{r=h,a=u}),c={name:e,url:d,texture:null,status:"loading",width:0,height:0,error:"",components:i?[i]:[],repeat:t,references:1,promise:o},l=s.load(d,h=>{c.status="ready",c.width=h.image?.naturalWidth||h.image?.width||0,c.height=h.image?.naturalHeight||h.image?.height||0,c.error="",r(h)},void 0,h=>{c.status="error",c.error=h?.message||"Image decode or load failed",a(h)});return c.texture=l,l.colorSpace=n,l.wrapS=t?Ie:Jt,l.wrapT=t?Ie:Jt,l.anisotropy=2,t||(l.generateMipmaps=!1,l.minFilter=ai,l.magFilter=ai),li.set(d,l),ci.set(d,c),l}function xn(d){let t=li.get(d),e=ci.get(d);return!t||!e||(e.references=Math.max(0,e.references-1),e.references>0)?!1:(li.delete(d),ci.delete(d),t.dispose(),!0)}function yn(){return[...ci.values()]}import{ParticleLightManager as cc}from"./ParticleLightManager.js";import{ThunderBoltQualityPresets as Fs,thunderBoltConfig as Nr}from"./config.js";var nc=It,Lr=d=>Math.max(0,Math.min(1,d)),Vt=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)};var At=24,vn=4,sc=`
  attribute vec3 aRadial;
  attribute float aAlong, aDeformAlong, aTaper, aBirth, aLife, aGrow, aStrength, aSeed, aInitial, aEnabled;
  uniform float uTime, uWidth, uDeformationStrength, uDeformationSpeed;
  varying float vAlong, vAge, vLife, vGrow, vStrength, vSeed, vInitial, vEnabled, vFacing;
  void main() {
    float wave = sin(uTime * uDeformationSpeed + aDeformAlong * 19.0 + aSeed * 6.28318);
    float envelope = sin(3.14159265 * aDeformAlong);
    vec3 p = position + vec3(cos(aSeed * 6.28318), 0.0, sin(aSeed * 6.28318)) * (wave * uDeformationStrength * envelope);
    p += aRadial * (uWidth * aTaper);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    vAlong = aAlong; vAge = max(0.0, uTime - aBirth); vLife = aLife; vGrow = aGrow;
    vStrength = aStrength; vSeed = aSeed; vInitial = aInitial; vEnabled = aEnabled;
    vec3 n = normalize(mat3(modelMatrix) * aRadial);
    vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
  }
`,rc=`
  uniform vec3 uColor;
  uniform float uBrightness, uOpacity, uFlowSpeed, uFlicker, uEndingFade, uSoftGlow, uPulseSpeed, uPulseIntensity;
  uniform float uDeformationStrength, uDeformationSpeed;
  uniform float uInitialIntensity, uRestrike, uRestrikeStrength, uTime;
  varying float vAlong, vAge, vLife, vGrow, vStrength, vSeed, vInitial, vEnabled, vFacing;
  void main() {
    float progress = clamp(vAge / max(vGrow, 0.001), 0.0, 1.0);
    if (vEnabled < 0.5 || vAge >= vLife || vAlong > progress) discard;
    float tip = 1.0 - smoothstep(progress - 0.065, progress, vAlong);
    float lifeFade = 1.0 - smoothstep(vLife * 0.68, vLife, vAge);
    float flicker = 1.0 - uFlicker * (0.5 + 0.5 * sin(uTime * (11.0 + vSeed * 7.0) + vSeed * 29.0));
    float flow = 0.78 + 0.22 * (0.5 + 0.5 * sin(vAlong * 27.0 - uTime * uFlowSpeed + vSeed * 6.28318));
    float pulse = 1.0 + uPulseIntensity * (0.5 + 0.5 * sin(vAlong * 31.0 - uTime * uPulseSpeed + vSeed * 12.0));
    float transverse = mix(1.0, pow(max(0.0, 1.0 - vFacing), 1.35), uSoftGlow);
    float impactBoost = 1.0 + vInitial * max(0.0, uInitialIntensity - 1.0) * exp(-vAge * 6.0);
    float restrikeBoost = 1.0 + uRestrike * uRestrikeStrength;
    float alpha = uOpacity * vStrength * tip * lifeFade * flicker * uEndingFade * transverse;
    vec3 rgb = uColor * uBrightness * vStrength * flow * pulse * impactBoost * restrikeBoost * transverse;
    gl_FragColor = vec4(rgb, alpha);
  }
`;function Ps(d,t,e,i,n=0){return new gt({transparent:!0,depthTest:!0,depthWrite:!1,side:zt,blending:nc,uniforms:{uColor:{value:new k(d)},uWidth:{value:t},uBrightness:{value:e},uOpacity:{value:i.groundArcOpacity},uFlowSpeed:{value:i.groundArcFlowSpeed},uFlicker:{value:i.groundArcFlickerIntensity},uEndingFade:{value:1},uSoftGlow:{value:n},uPulseSpeed:{value:i.groundArcPulseSpeed},uPulseIntensity:{value:i.groundArcPulseIntensity},uDeformationStrength:{value:i.groundArcDeformationStrength},uDeformationSpeed:{value:i.groundArcDeformationSpeed},uInitialIntensity:{value:i.groundArcInitialBurstIntensity},uRestrike:{value:0},uRestrikeStrength:{value:i.groundArcRestrikeResponseStrength},uTime:{value:0}},vertexShader:sc,fragmentShader:rc})}var _n=class{constructor(t){this.config=t,this.group=new ht,this.group.name="ThunderBoltGroundElectricity",this.slots=Array.from({length:At},(e,i)=>({index:i,birth:-1/0,life:0,branchCount:0,seed:0})),this.mainSegments=8,this.branchSegments=4,this.tubeSides=4,this.ringVertices=this.tubeSides+1,this.pathDescriptors=[],this.attributes={},this.geometry=null,this.coreMaterial=Ps(t.groundArcCoreColor,t.groundArcCoreThickness*.5,t.groundArcCoreBrightness,t),this.sheathMaterial=Ps(t.groundArcCoreColor,t.groundArcSheathWidth*.5,t.groundArcSheathBrightness,t,.2),this.glowMaterial=Ps(t.groundArcGlowColor,t.groundArcGlowWidth*.5,t.groundArcGlowBrightness,t,1),this.rebuildGeometry(!0),this.core=new ut(this.geometry,this.coreMaterial),this.sheath=new ut(this.geometry,this.sheathMaterial),this.glow=new ut(this.geometry,this.glowMaterial),this.core.name="Ground arc core",this.sheath.name="Ground arc sheath",this.glow.name="Ground arc glow",this.core.frustumCulled=!1,this.glow.frustumCulled=!1,this.group.add(this.glow,this.sheath,this.core),this.nextDischargeTime=0,this.spawnSerial=0,this.initialBurstStarted=!1,this.sustainStarted=!1,this.lastRestrike=0,this.activeArcs=0,this.activeBranches=0,this.freezeStartedAt=null,this.frozenTimeTotal=0,this.freezeSetting=!1,this.lastTime=0,this.lastRawTime=0,this.lastIntensity=0,this.lastShow=!0,this.lastPhase="IDLE",this.lastPhaseElapsed=0,this.lastRestrikeValue=0,this.visualCulled=!1,this.visualDirty=!1,this.geometryDirty=!1,this.diagnosticMode=null,this.diagnosticOverride=null,this.radiusDiagnosticEnabled=!1,this.radiusDiagnostic=this.createRadiusDiagnostic(),this.group.add(this.radiusDiagnostic),this.applySettings(t)}rebuildGeometry(t=!1){this.geometry&&this.geometry.dispose(),this.mainSegments=Math.max(4,Math.min(24,Math.floor(Number(this.config.groundArcMainSegments)||8))),this.branchSegments=Math.max(2,Math.min(12,Math.floor(Number(this.config.groundArcBranchSegments)||4))),this.tubeSides=Math.max(3,Math.min(8,Math.floor(Number(this.config.groundArcTubeSides)||4))),this.topologyKey=`${this.mainSegments}:${this.branchSegments}:${this.tubeSides}`,this.ringVertices=this.tubeSides+1,this.pathDescriptors=[];let e=0,i=0;for(let s=0;s<At;s++){let r=[];for(let a=-1;a<vn;a++){let o=a<0?this.mainSegments:this.branchSegments,c={arc:s,branch:a,segments:o,start:e,indexCount:o*this.tubeSides*6,submitted:!1},l=new Uint16Array(c.indexCount),h=0;for(let u=0;u<o;u++){let f=e+u*this.ringVertices,p=f+this.ringVertices;for(let m=0;m<this.tubeSides;m++){let g=f+m,x=g+1,v=p+m,S=v+1;l[h++]=g,l[h++]=v,l[h++]=x,l[h++]=x,l[h++]=v,l[h++]=S}}c.indices=l,r.push(c),e+=(o+1)*this.ringVertices,i+=c.indexCount}this.pathDescriptors.push(r)}let n=s=>new Float32Array(s);if(this.attributes={position:n(e*3),aRadial:n(e*3),aAlong:n(e),aDeformAlong:n(e),aTaper:n(e),aBirth:n(e),aLife:n(e),aGrow:n(e),aStrength:n(e),aSeed:n(e),aInitial:n(e),aEnabled:n(e)},this.indexArray=new Uint16Array(i),this.submittedIndexCount=0,this.submittedVertexCount=0,this.geometry=new tt,this.geometry.setAttribute("position",new q(this.attributes.position,3).setUsage(st)),Object.entries(this.attributes).filter(([s])=>s!=="position").forEach(([s,r])=>this.geometry.setAttribute(s,new q(r,s==="aRadial"?3:1).setUsage(st))),this.geometry.setIndex(new q(this.indexArray,1).setUsage(st)),this.geometry.setDrawRange(0,0),this.updateBounds(),this.geometryNeedsFullUpload=!0,this.dirtyVertexStart=1/0,this.dirtyVertexEnd=-1/0,this.core&&(this.core.geometry=this.sheath.geometry=this.glow.geometry=this.geometry),t)for(let s=0;s<At;s++)this.slots[s].life>0&&this.rebuildArc(s);this.markGeometryDirty(),this.updateSubmittedIndices(this.lastTime,!1)}updateSubmittedIndices(t,e){let i=0,n=0,s=!1,r=Math.max(0,Math.min(At,Math.floor(Number(this.config.groundArcCount)||0)));for(let a=0;a<At;a++){let o=this.slots[a],c=a<r&&o.life>0&&t-o.birth<o.life;for(let l of this.pathDescriptors[a]){let h=e&&c&&l.active&&(l.branch<0||l.branch<Math.max(0,Math.min(vn,Math.floor(Number(this.config.groundArcBranchCount)||0))))&&(this.diagnosticMode!=="branches"||l.branch>=0);l.submitted!==h&&(l.submitted=h,s=!0),h&&(i+=l.indexCount,n+=(l.segments+1)*this.ringVertices)}}if(i!==this.submittedIndexCount&&(s=!0),s){let a=0;for(let o of this.pathDescriptors)for(let c of o)c.submitted&&(this.indexArray.set(c.indices,a),a+=c.indexCount)}this.submittedIndexCount=i,this.submittedVertexCount=n,this.geometry.setDrawRange(0,i),s&&i>0&&(this.geometry.index.clearUpdateRanges(),this.geometry.index.addUpdateRange(0,i),this.geometry.index.needsUpdate=!0)}getMaxReach(){return Math.max(.05,Number(this.config.groundElectricityRadius)||3)*Math.max(.01,Number(this.config.groundArcRadiusMultiplier)||1)}updateBounds(){if(!this.geometry||!this.config)return;let t=this.getMaxReach()+this.getTubeRadius()+Math.max(0,Number(this.config.groundArcDeformationStrength)||0);this.geometry.boundingSphere=new j(new y(0,Number(this.config.groundOffset)||0,0),t)}getTubeRadius(){let t=1.28*Math.max(1,Number(this.config.groundArcBranchThicknessMultiplier)||0);return Math.max(Number(this.config.groundArcCoreThickness)||0,Number(this.config.groundArcSheathWidth)||0,Number(this.config.groundArcGlowWidth)||0)*.5*t}getCenterlineLimit(){return Math.max(.05,this.getMaxReach()-this.getTubeRadius()-Math.max(0,Number(this.config.groundArcDeformationStrength)||0))}createRadiusDiagnostic(){let t=[];for(let n=0;n<96;n++){let s=n/96*Math.PI*2;t.push(new y(Math.cos(s),0,Math.sin(s)))}let e=new tt().setFromPoints(t),i=new ei(e,new Ue({color:6344703,transparent:!0,opacity:.75,depthTest:!0,depthWrite:!1}));return i.name="Ground electricity radius diagnostic",i.frustumCulled=!0,i.visible=!1,i}updateRadiusDiagnostic(){let t=this.getMaxReach();this.radiusDiagnostic.scale.set(t,1,t),this.radiusDiagnostic.position.y=(Number(this.config.groundOffset)||0)+.002}setRadiusDiagnostic(t){this.radiusDiagnosticEnabled=!!t,this.radiusDiagnostic.visible=this.radiusDiagnosticEnabled&&this.group.visible}syncFreeze(t){let e=this.config.groundArcFreezeAnimation===!0;return e&&!this.freezeSetting?this.freezeStartedAt=t:!e&&this.freezeSetting&&this.freezeStartedAt!==null&&(this.frozenTimeTotal+=Math.max(0,t-this.freezeStartedAt),this.freezeStartedAt=null),this.freezeSetting=e,t-this.frozenTimeTotal-(this.freezeStartedAt===null?0:Math.max(0,t-this.freezeStartedAt))}triggerInitialBurst(t,e=!1){let i=this.syncFreeze(t);this.initialBurstStarted=!0,e||(this.sustainStarted=!1);let n=Math.max(0,Math.min(At,Math.floor(Number(this.config.groundArcCount)||0)));for(let s=0;s<At;s++)s<n?this.spawnArc(s,i,!0,1):this.clearArc(s);this.markGeometryDirty()}spawnArc(t,e,i=!1,n=1){let s=this.config,r=this.slots[t],a=(Number(s.randomSeed)||0)+404+this.spawnSerial++*17.17,o=c=>Vt(a,c);r.birth=e,r.lifeRandom=.72+o(5)*.62,r.lengthRandom=o(1),r.angle=o(2)*Math.PI*2,r.widthVariation=.72+o(3)*.56,r.energyBoost=n,r.initial=i,r.pathSeed=a,r.seed=o(6),r.life=Math.max(.08,Number(s.groundArcLifetime)||.85)*r.lifeRandom,this.visualCulled?this.geometryDirty=!0:this.rebuildArc(t)}rebuildArc(t){let e=this.config,i=this.slots[t],n=i.pathSeed,s=m=>Vt(n,m),r=Math.max(.05,Number(e.groundArcMinimumLength)||0),a=Math.min(this.getCenterlineLimit(),Math.max(r,Number(e.groundArcMaximumLength)||r)),o=i.initial?Math.max(1,Number(e.groundArcInitialBurstRadiusMultiplier)||1):1,c=Math.min(this.getCenterlineLimit(),(r+Math.pow(i.lengthRandom,1.8)*(a-r))*o),l=i.widthVariation,h=(i.initial?1:.7+s(4)*.45)*i.energyBoost;i.life=Math.max(.08,Number(e.groundArcLifetime)||.85)*i.lifeRandom;let u=Math.min(i.life*.52,Math.max(.045,c/Math.max(.1,Number(e.groundArcPropagationSpeed)||18))),f=this.makeMainPath(n,c,i.angle);i.basePath=f,i.branchCount=0,this.writePath(this.pathDescriptors[t][0],f,l,i,h,u,i.initial);let p=Math.max(0,Math.min(vn,Math.floor(Number(e.groundArcBranchCount)||0)));for(let m=0;m<vn;m++){let g=this.pathDescriptors[t][m+1],x=Lr(Number(e.groundArcBranchProbability)||0);if(m>=p||s(20+m)>=x){this.disablePath(g);continue}let v=Math.round((.3+s(30+m)*.48)*this.mainSegments)/this.mainSegments,S=0,M=v*(f.length-1),b=Math.floor(M),T=M-b;for(let P=1;P<=b;P++)S+=Math.hypot(f[P][0]-f[P-1][0],f[P][1]-f[P-1][1],f[P][2]-f[P-1][2]);b+1<f.length&&(S+=Math.hypot(f[b+1][0]-f[b][0],f[b+1][1]-f[b][1],f[b+1][2]-f[b][2])*T);let A=S/Math.max(.1,Number(e.groundArcPropagationSpeed)||24);if(A>=i.life-.04){this.disablePath(g);continue}let I=this.makeBranchPath(n+m*13,f,v,c,i.angle,m),E=0;for(let P=1;P<I.length;P++)E+=Math.hypot(I[P][0]-I[P-1][0],I[P][1]-I[P-1][1],I[P][2]-I[P-1][2]);let R=Math.max(.015,E/Math.max(.1,Number(e.groundArcPropagationSpeed)||24)),D=l*Math.max(0,Number(e.groundArcBranchThicknessMultiplier)||0);g.rootT=v,this.writePath(g,I,D,i,h*(.64+s(40+m)*.24),Math.min(R,i.life-A),i.initial,i.birth+A,i.life-A,v),i.branchCount++}this.markArcRange(t)}makeMainPath(t,e,i){let n=this.config,s=Math.cos(i),r=Math.sin(i),a=-r,o=s,c=Math.max(0,Number(n.groundArcLargeDisplacement)||0),l=Math.max(0,Number(n.groundArcFineDisplacement)||0),h=Math.max(0,Number(n.groundArcVerticalDisplacement)||0),u=Math.max(0,Number(n.groundOffset)||0)+this.getTubeRadius()+.005,f=[];for(let p=0;p<=this.mainSegments;p++){let m=p/this.mainSegments,g=Math.sin(Math.PI*m),x=Math.sin(t*2.7+p*(.7+Vt(t,71)*.5))*c*g,v=(Vt(t,90+p)-.5)*l*2*g,S=Math.sin(t*4.3+p*1.6)*h*g,M=Math.hypot(s*e*m+a*(x+v),r*e*m+o*(x+v)),b=M>this.getCenterlineLimit()?this.getCenterlineLimit()/M:1;f.push([(s*e*m+a*(x+v))*b,Math.max(u,u+S),(r*e*m+o*(x+v))*b])}return f[0]=[0,u,0],f}makeBranchPath(t,e,i,n,s,r){let a=this.config,o=i*(e.length-1),c=Math.floor(o),l=o-c,h=e[c],u=e[Math.min(c+1,e.length-1)],f=[h[0]+(u[0]-h[0])*l,h[1]+(u[1]-h[1])*l,h[2]+(u[2]-h[2])*l],p=Math.atan2(u[2]-h[2],u[0]-h[0]),m=(Vt(t,5)<.5?-1:1)*(.55+Vt(t,6)*.85),g=p+m,x=n*Math.max(0,Number(a.groundArcBranchLengthMultiplier)||0)*(.55+Vt(t,7)*.7),v=Math.cos(g),S=Math.sin(g),M=-S,b=v,T=Math.max(0,Number(a.groundOffset)||0)+this.getTubeRadius()+.005,A=this.getCenterlineLimit(),I=[];for(let E=0;E<=this.branchSegments;E++){let R=E/this.branchSegments,D=Math.sin(Math.PI*R),P=Math.sin(t*.7+E*1.4+r)*Number(a.groundArcLargeDisplacement||0)*.55*D,w=(Vt(t,20+E)-.5)*Number(a.groundArcFineDisplacement||0)*D,_=Math.sin(t+E*1.7)*Number(a.groundArcVerticalDisplacement||0)*D,L=f[0]+v*x*R+M*(P+w),G=f[2]+S*x*R+b*(P+w),U=Math.hypot(L,G),F=U>A?A/U:1;I.push([L*F,Math.max(T,T+_),G*F])}return I[0]=f,I}writePath(t,e,i,n,s,r,a,o=n.birth,c=n.life,l=0){let{position:h,aRadial:u,aAlong:f,aDeformAlong:p,aTaper:m,aBirth:g,aLife:x,aGrow:v,aStrength:S,aSeed:M,aInitial:b,aEnabled:T}=this.attributes,A=t.segments;for(let E=0;E<=A;E++){let R=E/A,D=Math.min(e.length-1,Math.round(R*(e.length-1))),P=e[D],w=e[Math.max(0,D-1)],_=e[Math.min(e.length-1,D+1)],L=_[0]-w[0],G=_[1]-w[1],U=_[2]-w[2],F=Math.hypot(L,G,U)||1;L/=F,G/=F,U/=F;let W=-U,Z=0,$=L,bt=Math.hypot(W,$);bt<1e-4&&(W=1,$=0,bt=1),W/=bt,$/=bt;let Pt=Z*U-$*G,Ht=$*L-W*U,Wt=W*G-Z*L,de=Math.hypot(Pt,Ht,Wt)||1;Pt/=de,Ht/=de,Wt/=de;let pi=Math.max(.015,Math.pow(Math.max(0,Math.sin(Math.PI*R)),.65))*i;for(let Ct=0;Ct<this.ringVertices;Ct++){let yt=Ct/this.tubeSides*Math.PI*2,ie=W*Math.cos(yt)+Pt*Math.sin(yt),Ge=Z*Math.cos(yt)+Ht*Math.sin(yt),Ve=$*Math.cos(yt)+Wt*Math.sin(yt),rt=t.start+E*this.ringVertices+Ct;h[rt*3]=P[0],h[rt*3+1]=P[1],h[rt*3+2]=P[2],u[rt*3]=ie,u[rt*3+1]=Ge,u[rt*3+2]=Ve,m[rt]=pi,g[rt]=o,x[rt]=c,v[rt]=r,S[rt]=s,M[rt]=n.seed,b[rt]=a?1:0,T[rt]=1,f[rt]=R,p[rt]=l+(1-l)*R}}t.active=!0;let I=this.diagnosticMode!=="branches"||t.branch>=0;T.fill(I?1:0,t.start,t.start+(A+1)*this.ringVertices)}disablePath(t){let e=t.start,i=(t.segments+1)*this.ringVertices;this.attributes.aEnabled.fill(0,e,e+i),t.active=!1}clearArc(t){this.pathDescriptors[t].forEach(e=>this.disablePath(e)),this.markArcRange(t),this.slots[t].birth=-1/0,this.slots[t].life=0,this.slots[t].branchCount=0}markGeometryDirty(){if(this.visualCulled){this.geometryDirty=!0,this.visualDirty=!0;return}let t=this.geometryNeedsFullUpload,e=t?0:this.dirtyVertexStart,i=t?this.attributes.position.length/3:this.dirtyVertexEnd;if(i<=e)return;Object.entries({position:3,aRadial:3,aAlong:1,aDeformAlong:1,aTaper:1,aBirth:1,aLife:1,aGrow:1,aStrength:1,aSeed:1,aInitial:1,aEnabled:1}).forEach(([s,r])=>{let a=this.geometry.attributes[s];a.clearUpdateRanges(),a.addUpdateRange(e*r,(i-e)*r),a.needsUpdate=!0}),this.geometryNeedsFullUpload=!1,this.dirtyVertexStart=1/0,this.dirtyVertexEnd=-1/0}markArcRange(t){let e=this.pathDescriptors?.[t];if(!e?.length)return;this.dirtyVertexStart=Math.min(this.dirtyVertexStart,e[0].start);let i=e[e.length-1];this.dirtyVertexEnd=Math.max(this.dirtyVertexEnd,i.start+(i.segments+1)*this.ringVertices)}findExpiredSlot(t,e){for(let i=0;i<e;i++)if(t-this.slots[i].birth>=this.slots[i].life)return i;return-1}applyRestrike(t,e,i){if(e<=.55)return;let n=this.findExpiredSlot(t,i);n>=0&&this.spawnArc(n,t,!1,1+e*.7)}setVisualCulled(t){this.visualCulled=!!t}update(t,e,i=!0,n="SUSTAINED",s=0,r=0,a=0,o=!1){let c=this.config,l=this.syncFreeze(t);this.lastRawTime=t,this.lastIntensity=e,this.lastShow=i,this.lastPhase=n,this.lastPhaseElapsed=s,this.lastRestrikeValue=r;let h=Math.max(0,Math.min(At,Math.floor(Number(c.groundArcCount)||0))),u=this.lastRestrike,f=!1;if(h!==this.lastCount){for(let E=h;E<At;E++)this.slots[E].life>0&&(this.clearArc(E),f=!0);this.lastCount=h}if(n==="FORMING"&&!this.initialBurstStarted&&(this.triggerInitialBurst(t),f=!0),n==="SUSTAINED"){if(this.sustainStarted||(this.sustainStarted=!0,this.nextDischargeTime=l+.12),l>=this.nextDischargeTime&&!this.freezeSetting){let E=this.findExpiredSlot(l,h);E>=0&&h>0&&(this.spawnArc(E,l),f=!0);let R=Math.max(.1,Number(c.groundArcDischargeFrequency)||1);this.nextDischargeTime=l+1/R*(.72+Vt(Number(c.randomSeed)||0,Math.floor(l*R)+910)*.56)}u<=.55&&r>.55&&!this.freezeSetting&&(this.applyRestrike(l,r,h),f=!0)}this.lastRestrike=r,f&&this.markGeometryDirty(),this.activeArcs=0,this.activeBranches=0;for(let E=0;E<h;E++)l-this.slots[E].birth<this.slots[E].life&&this.slots[E].life>0&&(this.activeArcs++,this.activeBranches+=this.slots[E].branchCount);let p=i&&c.groundArcEnabled!==!1&&h>0&&n!=="IDLE"&&n!=="FINISHED",m=n==="DISSIPATING"?1-Lr(s/Math.max(.01,Number(c.groundArcEndingFadeDuration)||.2)):1,g=Math.max(0,Number(c.groundArcOpacity)||0)*(n==="DISSIPATING"?1:Math.max(.15,e)),x=Math.max(0,Number(c.groundArcFlowSpeed)||0),v=Math.max(0,Number(c.groundArcFlickerIntensity)||0),S=Math.max(0,Number(c.groundArcInitialBurstIntensity)||0),M=Math.max(0,Number(c.groundArcRestrikeResponseStrength)||0);[this.coreMaterial,this.sheathMaterial,this.glowMaterial].forEach(E=>{E.uniforms.uOpacity.value=g,E.uniforms.uEndingFade.value=m,E.uniforms.uFlowSpeed.value=x,E.uniforms.uFlicker.value=v,E.uniforms.uInitialIntensity.value=S,E.uniforms.uRestrike.value=r,E.uniforms.uRestrikeStrength.value=M}),this.setDiagnostic(this.diagnosticOverride||c.groundArcDiagnostic,!!this.diagnosticOverride);let b=Math.max(0,Number(c.groundArcPulseSpeed)||0),T=Math.max(0,Number(c.groundArcPulseIntensity)||0),A=Math.max(0,Number(c.groundArcDeformationStrength)||0),I=Math.max(0,Number(c.groundArcDeformationSpeed)||0);if([this.coreMaterial,this.sheathMaterial,this.glowMaterial].forEach(E=>{E.uniforms.uTime.value=l,E.uniforms.uPulseSpeed.value=b,E.uniforms.uPulseIntensity.value=T,E.uniforms.uDeformationStrength.value=A,E.uniforms.uDeformationSpeed.value=I}),this.group.visible=!o&&p&&m>0,!o&&this.geometryDirty){for(let E=0;E<h;E++)this.slots[E].life>0&&l-this.slots[E].birth<this.slots[E].life&&this.rebuildArc(E);this.visualCulled=!1,this.markGeometryDirty(),this.geometryDirty=!1,this.visualDirty=!1}o?this.visualDirty=!0:this.updateSubmittedIndices(l,this.group.visible),this.radiusDiagnostic.visible=this.radiusDiagnosticEnabled&&this.group.visible,this.core.visible=this.group.visible&&this.showCore,this.sheath.visible=this.group.visible&&this.showSheath,this.glow.visible=this.group.visible&&this.showGlow,this.lastTime=l}setDiagnostic(t="production",e=!1){if(e?this.diagnosticOverride=t:t!==this.diagnosticOverride&&(this.diagnosticOverride=null),t===this.diagnosticMode)return;this.diagnosticMode=t;for(let n of this.pathDescriptors)for(let s of n)if(s.active){let r=(s.segments+1)*this.ringVertices;this.attributes.aEnabled.fill(t!=="branches"||s.branch>=0?1:0,s.start,s.start+r)}this.geometry&&(this.geometry.attributes.aEnabled.needsUpdate=!0),this.showCore=t!=="glow",this.showSheath=t!=="core"&&t!=="glow"&&t!=="wireframe",this.showGlow=t!=="core"&&t!=="wireframe";let i=t==="wireframe";this.coreMaterial.wireframe!==i&&(this.coreMaterial.wireframe=i,this.coreMaterial.needsUpdate=!0),[this.sheathMaterial,this.glowMaterial].forEach(n=>{n.wireframe&&(n.wireframe=!1,n.needsUpdate=!0)})}applySettings(t){this.config=t,`${Math.max(4,Math.min(24,Math.floor(Number(t.groundArcMainSegments)||8)))}:${Math.max(2,Math.min(12,Math.floor(Number(t.groundArcBranchSegments)||4)))}:${Math.max(3,Math.min(8,Math.floor(Number(t.groundArcTubeSides)||4)))}`!==this.topologyKey&&this.rebuildGeometry(!0),this.coreMaterial.uniforms.uColor.value.set(t.groundArcCoreColor),this.sheathMaterial.uniforms.uColor.value.set(t.groundArcCoreColor),this.glowMaterial.uniforms.uColor.value.set(t.groundArcGlowColor),this.coreMaterial.uniforms.uWidth.value=Math.max(0,Number(t.groundArcCoreThickness)||0)*.5,this.sheathMaterial.uniforms.uWidth.value=Math.max(0,Number(t.groundArcSheathWidth)||0)*.5,this.glowMaterial.uniforms.uWidth.value=Math.max(0,Number(t.groundArcGlowWidth)||0)*.5,this.coreMaterial.uniforms.uBrightness.value=Math.max(0,Number(t.groundArcCoreBrightness)||0),this.sheathMaterial.uniforms.uBrightness.value=Math.max(0,Number(t.groundArcSheathBrightness)||0),this.glowMaterial.uniforms.uBrightness.value=Math.max(0,Number(t.groundArcGlowBrightness)||0),this.coreMaterial.uniforms.uOpacity.value=this.sheathMaterial.uniforms.uOpacity.value=this.glowMaterial.uniforms.uOpacity.value=Math.max(0,Number(t.groundArcOpacity)||0),this.setDiagnostic(this.diagnosticOverride||t.groundArcDiagnostic,!!this.diagnosticOverride);let i=!1;for(let n=0;n<At;n++)this.slots[n].life>0&&this.lastTime-this.slots[n].birth<this.slots[n].life&&(this.rebuildArc(n),i=!0);i&&this.markGeometryDirty(),this.updateRadiusDiagnostic(),this.updateBounds(),this.geometry&&this.slots&&this.update(this.lastRawTime,this.lastIntensity,t.visibility?.groundElectricity!==!1&&this.lastShow,this.lastPhase,this.lastPhaseElapsed,this.lastRestrikeValue)}reset(){for(let t=0;t<At;t++)this.clearArc(t);this.markGeometryDirty(),this.initialBurstStarted=!1,this.sustainStarted=!1,this.nextDischargeTime=0,this.lastRestrike=0,this.activeArcs=0,this.activeBranches=0,this.frozenTimeTotal=0,this.freezeStartedAt=null,this.freezeSetting=!1,this.lastCount=0,this.core.visible=!1,this.sheath.visible=!1,this.glow.visible=!1,this.group.visible=!1,this.radiusDiagnostic.visible=!1,this.geometry.setDrawRange(0,0)}getDiagnostics(){let t=this.core.visible,e=this.sheath.visible,i=this.glow.visible,n=(t?1:0)+(e?1:0)+(i?1:0),s=this.submittedIndexCount/3,r=this.group.visible?s*n:0;return{activeArcs:this.activeArcs,activeBranches:this.activeBranches,drawCalls:n,triangles:r,trianglesPerLayer:s,submittedIndexCount:this.group.visible?this.submittedIndexCount:0,allocatedIndexCapacity:this.indexArray.length,unusedIndexCapacity:this.indexArray.length-this.submittedIndexCount,vertices:this.group.visible?this.submittedVertexCount*n:0,allocatedVertexCapacity:this.attributes.position.length/3,textureCount:0}}dispose(){this.geometry.dispose(),this.coreMaterial.dispose(),this.sheathMaterial.dispose(),this.glowMaterial.dispose(),this.radiusDiagnostic.geometry.dispose(),this.radiusDiagnostic.material.dispose()}};var Ds=It,z=(d,t,e)=>Math.max(t,Math.min(e,d)),ft=d=>z(d,0,1),O=(d,t)=>Number.isFinite(Number(d))?Number(d):t,Y=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},Ls=d=>d*d*(3-2*d);function hi(d,t,e=0){let i=Math.floor(d),n=Math.floor(t),s=Ls(d-i),r=Ls(t-n),a=Y(e,i*374761393+n*668265263),o=Y(e,(i+1)*374761393+n*668265263),c=Y(e,i*374761393+(n+1)*668265263),l=Y(e,(i+1)*374761393+(n+1)*668265263),h=a+(o-a)*s,u=c+(l-c)*s;return(h+(u-h)*r)*2-1}function ze(d,t,e=0){let i=Math.floor(d),n=Math.floor(t),s=d-i,r=Ls(t-n),a=Y(e,i*374761393+n*668265263),o=Y(e,(i+1)*374761393+n*668265263),c=Y(e,i*374761393+(n+1)*668265263),l=Y(e,(i+1)*374761393+(n+1)*668265263),h=a+(o-a)*s,u=c+(l-c)*s;return(h+(u-h)*r)*2-1}function Sn(d,t){return new k(d||t)}var Mn=class{constructor(t){this.config=t,this.maxSegments=z(Math.round(Number(t.proceduralBeamSegments)||96),8,192);let e=z(Math.round(Number(t.proceduralPrimaryBranchCount)||0),0,32),i=z(Math.round(Number(t.proceduralSecondaryBranchCount)||0),0,64),n=Math.max(0,O(t.proceduralRestrikeBranchBoost,.35));this.maxPrimaryBranches=Math.min(32,e+Math.ceil(e*n)),this.maxSecondaryBranches=Math.min(64,i+Math.ceil(i*n)),this.maxPrimarySteps=20,this.maxSecondarySteps=12,this.quadCapacity=this.maxSegments*2+this.maxPrimaryBranches*this.maxPrimarySteps+this.maxSecondaryBranches*this.maxSecondarySteps,this.positions=new Float32Array(this.quadCapacity*4*3),this.centers=new Float32Array(this.quadCapacity*4*3),this.tangents=new Float32Array(this.quadCapacity*4*3),this.sides=new Float32Array(this.quadCapacity*4),this.widths=new Float32Array(this.quadCapacity*4),this.uvs=new Float32Array(this.quadCapacity*4*2),this.kinds=new Float32Array(this.quadCapacity*4),this.lifetimes=new Float32Array(this.quadCapacity*4),this.layers=new Float32Array(this.quadCapacity*4),this.energyOrigins=new Float32Array(this.quadCapacity*4),this.mainBoltTriangles=0,this.primaryBranchTriangles=0,this.secondaryBranchTriangles=0;let s=[];for(let a=0;a<this.quadCapacity;a++){let o=a*4;s.push(o,o+1,o+2,o+1,o+3,o+2)}this.geometry=new tt,this.setGeometryAttributes(this.geometry),this.geometry.setIndex(s),this.geometry.setDrawRange(0,this.quadCapacity*6),this.material=new gt({transparent:!0,depthTest:!0,depthWrite:!1,extensions:{derivatives:!0},blending:t.proceduralBlending==="normal"?ce:Ds,side:zt,uniforms:{uTime:{value:0},uIntensity:{value:0},uOpacity:{value:1},uCoreColor:{value:Sn(t.proceduralCoreColor,"#ffffff")},uSheathColor:{value:Sn(t.proceduralSheathColor,"#709cff")},uGlowColor:{value:Sn(t.proceduralGlowColor,"#345cff")},uOuterGlowColor:{value:Sn(t.proceduralOuterGlowColor,"#4169df")},uCoreBrightness:{value:t.proceduralCoreBrightness},uSheathBrightness:{value:t.proceduralSheathBrightness},uGlowBrightness:{value:t.proceduralGlowBrightness},uBranchBrightness:{value:t.proceduralBranchBrightness},uPrimaryBranchBrightness:{value:t.proceduralPrimaryBranchBrightness},uSecondaryBranchBrightness:{value:t.proceduralSecondaryBranchBrightness},uPrimaryGlowIntensity:{value:t.proceduralPrimaryGlowIntensity},uSecondaryGlowIntensity:{value:t.proceduralSecondaryGlowIntensity},uPrimaryGlowWidth:{value:t.proceduralPrimaryGlowWidth},uSecondaryGlowWidth:{value:t.proceduralSecondaryGlowWidth},uBranchBrightnessFalloff:{value:t.proceduralBranchBrightnessFalloff},uBoltFade:{value:1},uBranchFade:{value:1},uGlowFade:{value:1},uCoreWidth:{value:t.proceduralCoreWidth},uSheathWidth:{value:t.proceduralSheathWidth},uGlowWidth:{value:t.proceduralGlowWidth},uGlowOpacity:{value:t.proceduralGlowOpacity},uGlowSoftness:{value:t.proceduralGlowSoftness},uPulseSpeed:{value:t.proceduralPulseSpeed},uPulseStrength:{value:t.proceduralPulseStrength},uFlickerStrength:{value:t.proceduralFlickerStrength},uFlickerFrequency:{value:t.proceduralFlickerFrequency},uSurgeFrequency:{value:t.proceduralSurgeFrequency},uSurgeIntensity:{value:t.proceduralSurgeIntensity},uEnergyTravelSpeed:{value:t.proceduralEnergyTravelSpeed??4},uEnergyConcentration:{value:t.proceduralEnergyConcentration??.45},uEnergyBrightnessVariation:{value:t.proceduralEnergyBrightnessVariation??.35},uEnergyWidthVariation:{value:t.proceduralEnergyWidthVariation??.2},uEnergyGlowVariation:{value:t.proceduralEnergyGlowVariation??.3},uRestrike:{value:0},uRestrikeWidthBoost:{value:t.proceduralRestrikeWidthBoost??.2},uRestrikeBrightness:{value:t.proceduralRestrikeBrightness??.45},uRestrikeBranchBoost:{value:t.proceduralRestrikeBranchBoost??.35},uParentEnergyInfluence:{value:t.proceduralParentEnergyInfluence??.65},uBranchRootBrightness:{value:t.proceduralBranchRootBrightness??.9},uBranchRootWidthMultiplier:{value:t.proceduralBranchRootWidthMultiplier??1},uFrozen:{value:0},uDiagnostic:{value:0},uCoreVisible:{value:1},uSheathVisible:{value:1},uGlowVisible:{value:1},uPrimaryVisible:{value:1},uSecondaryVisible:{value:1}},vertexShader:`
        attribute vec3 aCenter;
        attribute vec3 aTangent;
        attribute float aSide;
        attribute float aWidth;
        attribute float aKind;
        attribute float aLife;
        attribute float aLayer;
        attribute float aEnergyOrigin;
        varying vec2 vUv;
        varying float vKind;
        varying float vLife;
        varying float vLayer;
        varying float vWidth;
        varying float vEnergy;
        varying float vEnergyOrigin;
        uniform float uTime;
        uniform float uEnergyTravelSpeed;
        uniform float uEnergyConcentration;
        uniform float uEnergyWidthVariation;
        uniform float uRestrike;
        uniform float uRestrikeWidthBoost;
        uniform float uParentEnergyInfluence;
        uniform float uBranchRootWidthMultiplier;
        float hash21(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * .1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * 2.0 - 1.0;
        }
        float pulseAt(float coord, float center, float width) {
          float d = abs(fract(coord - center + .5) - .5);
          return exp(-pow(d / max(.025, width), 2.0));
        }
        float channelEnergy(float coord, float timeValue) {
          float speed = max(0.0, uEnergyTravelSpeed);
          float packets = pulseAt(coord, fract(timeValue * speed * .73 + .07), .055 + (1.0 - uEnergyConcentration) * .14) * .72;
          packets += pulseAt(coord, fract(timeValue * speed * 1.11 + .43), .045 + (1.0 - uEnergyConcentration) * .11) * .58;
          packets += pulseAt(coord, fract(timeValue * speed * .89 + .79), .04 + (1.0 - uEnergyConcentration) * .09) * .48;
          float turbulence = noise2(vec2(coord * 5.1 - timeValue * speed * .42, timeValue * .31 + 2.7));
          return clamp(.12 + packets + turbulence * .06, .10, 1.0);
        }
        float localEnergy(float coord, float rootCoord, float along, float kind, float timeValue) {
          float result = .2;
          if (kind < .5) {
            result = channelEnergy(coord, timeValue);
          } else {
            float rootEnergy = channelEnergy(rootCoord, timeValue);
            float passed = fract(timeValue * max(0.0, uEnergyTravelSpeed) - rootCoord);
            float width = .045 + (1.0 - uEnergyConcentration) * .11;
            float branchPacket = exp(-pow((along - passed) / width, 2.0));
            float inherited = mix(.16 + rootEnergy * .30, max(rootEnergy * .65, branchPacket), clamp(uParentEnergyInfluence, 0.0, 1.0));
            result = clamp(max(inherited, channelEnergy(rootCoord + along * .09, timeValue) * .34), .12, 1.0);
          }
          return result;
        }
        void main() {
          vec3 worldCenter = (modelMatrix * vec4(aCenter, 1.0)).xyz;
          vec3 worldTangent = normalize(mat3(modelMatrix) * aTangent);
          vec3 toCamera = normalize(cameraPosition - worldCenter);
          vec3 ribbonSide = cross(toCamera, worldTangent);
          if (dot(ribbonSide, ribbonSide) < 0.000001) {
            vec3 fallbackUp = abs(worldTangent.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            ribbonSide = cross(fallbackUp, worldTangent);
          }
          ribbonSide = normalize(ribbonSide);
          float worldScale = length(modelMatrix[0].xyz);
          float energy = localEnergy(uv.y, aEnergyOrigin, uv.y, aKind, uTime);
          float energyWidth = clamp((1.0 + (energy - .42) * uEnergyWidthVariation) * (1.0 + uRestrike * uRestrikeWidthBoost), .72, 1.5);
          float rootWidth = aKind > .5 ? mix(uBranchRootWidthMultiplier, 1.0, smoothstep(0.0, .16, uv.y)) : 1.0;
          vec3 worldPosition = worldCenter + ribbonSide * aSide * aWidth * worldScale * energyWidth * rootWidth;
          vUv = uv;
          vKind = aKind;
          vLife = aLife;
          vLayer = aLayer;
          vWidth = aWidth * energyWidth * rootWidth;
          vEnergy = energy;
          vEnergyOrigin = aEnergyOrigin;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.0);
        }
      `,fragmentShader:`
        uniform float uTime;
        uniform float uIntensity;
        uniform float uOpacity;
        uniform vec3 uCoreColor;
        uniform vec3 uSheathColor;
        uniform vec3 uGlowColor;
        uniform vec3 uOuterGlowColor;
        uniform float uCoreBrightness;
        uniform float uSheathBrightness;
        uniform float uGlowBrightness;
        uniform float uBranchBrightness;
        uniform float uPrimaryBranchBrightness;
        uniform float uSecondaryBranchBrightness;
        uniform float uPrimaryGlowIntensity;
        uniform float uSecondaryGlowIntensity;
        uniform float uPrimaryGlowWidth;
        uniform float uSecondaryGlowWidth;
        uniform float uBranchBrightnessFalloff;
        uniform float uBoltFade;
        uniform float uBranchFade;
        uniform float uGlowFade;
        uniform float uCoreWidth;
        uniform float uSheathWidth;
        uniform float uGlowWidth;
        uniform float uGlowOpacity;
        uniform float uGlowSoftness;
        uniform float uPulseSpeed;
        uniform float uPulseStrength;
        uniform float uFlickerStrength;
        uniform float uFlickerFrequency;
        uniform float uSurgeFrequency;
        uniform float uSurgeIntensity;
        uniform float uEnergyBrightnessVariation;
        uniform float uEnergyGlowVariation;
        uniform float uRestrike;
        uniform float uRestrikeBrightness;
        uniform float uRestrikeBranchBoost;
        uniform float uBranchRootBrightness;
        uniform float uFrozen;
        uniform float uDiagnostic;
        uniform float uCoreVisible;
        uniform float uSheathVisible;
        uniform float uGlowVisible;
        uniform float uPrimaryVisible;
        uniform float uSecondaryVisible;
        varying vec2 vUv;
        varying float vKind;
        varying float vLife;
        varying float vLayer;
        varying float vWidth;
        varying float vEnergy;
        varying float vEnergyOrigin;
        void main() {
          if (vLife <= 0.001) discard;
          if (vKind > 1.5 && uSecondaryVisible < 0.5) discard;
          if (vKind > 0.5 && vKind < 1.5 && uPrimaryVisible < 0.5) discard;
          if (uDiagnostic > 9.5 && uDiagnostic < 10.5 && vKind > .5) discard;
          if (uDiagnostic > 10.5 && uDiagnostic < 11.5 && (vKind < .5 || vKind > 1.5)) discard;
          if (uDiagnostic > 11.5 && uDiagnostic < 12.5 && vKind < 1.5) discard;
          if (uDiagnostic > 13.5 && uDiagnostic < 14.5 && vKind < .5) discard;
          float softness = clamp(uGlowSoftness, 0.05, 2.0);
          float side = abs(vUv.x * 2.0 - 1.0);
          float aa = max(fwidth(side), 0.0015);
          bool branch = vKind > 0.5;
          bool secondary = vKind > 1.5;
          float geometryWidth = max(.001, vWidth * 2.0);
          float branchGlowWidth = secondary ? max(.001, uSecondaryGlowWidth) : max(.001, uPrimaryGlowWidth);
          float profileWidth = vLayer > .5 ? max(.001, uGlowWidth) : (branch ? max(geometryWidth, branchGlowWidth) : geometryWidth);
          float sheathRatio = clamp(uSheathWidth / profileWidth, 0.03, 0.9);
          float coreRatio = clamp(uCoreWidth / profileWidth, 0.008, sheathRatio * 0.8);
          // Keep the electrical variation broad and two-dimensional. The
          // previous 47/97/181 vertical bands directly encoded stripes into
          // each ribbon segment.
          // Longitudinal UV is intentionally not used for high-contrast
          // intensity bands. It maps directly to beam height and would turn
          // every modulation cycle into a horizontal stripe.
          float electricalNoise = .5 + .5 * (sin(vUv.x * 3.0 + uTime * 5.0) * .12 + sin(vUv.x * 7.0 - uTime * 7.0) * .08);
          float edgeNoise = (electricalNoise - .5) * .035;
          float coreRadius = max(.012, coreRatio * (.82 + electricalNoise * .22) + edgeNoise * .2 + aa);
          float sheathRadius = max(.09, sheathRatio * (0.95 + softness * .55 + electricalNoise * .18) + aa);
          float glowRadius = max(.28, .48 + softness * .36 + (electricalNoise - .5) * .08);
          float core = exp(-pow(side / coreRadius, 3.7));
          float sheath = exp(-pow(side / sheathRadius, 2.35));
          float glow = exp(-pow(max(0.0, side) / glowRadius, 2.0));
          glow *= .9 + .1 * electricalNoise;
          // The padded ribbon contains the profile, but its outer falloff is
          // explicitly brought to zero before the quad boundary.
          float containedEdge = 1.0 - smoothstep(.72, .96, side);
          glow *= containedEdge;
          sheath *= 1.0 - smoothstep(.9, 1.0, side);
          sheath *= 1.0 - core * 0.8;
          glow *= 1.0 - sheath * 0.42;
          float pulse = 1.0 + uPulseStrength * sin(uTime * uPulseSpeed * 6.283185 + electricalNoise * 2.0);
          float flicker = 1.0 - uFlickerStrength * (0.5 + 0.5 * sin(uTime * uFlickerFrequency * 6.283185 + vKind * 1.7));
          // Surges remain time-based with only a slow longitudinal bias. A
          // high exponent over repeated UV distance created horizontal glow
          // bars on the wide layer.
          float surge = 1.0 + uSurgeIntensity * pow(max(0.0, sin(uTime * uSurgeFrequency * 3.141592)), 6.0);
          // uIntensity is lifecycle intensity and is applied once to the
          // final electrical energy. vLife is reserved for branch lifetime.
          float lifecycle = max(0.0, uIntensity);
          float energy = max(0.0, pulse * flicker * surge) * lifecycle;
          float branchProgress = branch ? clamp(vUv.y, 0.0, 1.0) : 0.0;
          float branchBase = secondary ? uSecondaryBranchBrightness : uPrimaryBranchBrightness;
          float branchGlow = secondary ? uSecondaryGlowIntensity : uPrimaryGlowIntensity;
          float rootProfile = branch ? mix(uBranchRootBrightness, 1.0, smoothstep(0.0, .16, branchProgress)) : 1.0;
          float branchBoost = branch ? uBranchBrightness * branchBase * rootProfile * pow(max(.02, 1.0 - branchProgress), max(0.0, uBranchBrightnessFalloff)) : 1.0;
          if (uDiagnostic > 3.5 && uDiagnostic < 4.5 && vKind > 0.5) discard;
          if (uDiagnostic > 4.5 && vKind < 0.5) discard;
          if (uDiagnostic > .5 && uDiagnostic < 1.5) { sheath = 0.0; glow = 0.0; }
          if (uDiagnostic > 1.5 && uDiagnostic < 2.5) { core = 0.0; glow = 0.0; }
          if (uDiagnostic > 2.5 && uDiagnostic < 3.5) { core = 0.0; sheath = 0.0; }
          if (vLayer > .5) { core = 0.0; sheath = 0.0; }
          else if (!branch) { glow = 0.0; }
          float energyBrightness = clamp(1.0 + (vEnergy - .28) * uEnergyBrightnessVariation * 2.2, .35, 2.2);
          float restrikeBrightness = 1.0 + uRestrike * uRestrikeBrightness;
          float connectedBranchBoost = branch ? 1.0 + uRestrike * uRestrikeBranchBoost : 1.0;
          float coreTerm = core * uCoreVisible * uCoreBrightness * branchBoost * energyBrightness * restrikeBrightness * connectedBranchBoost;
          float sheathTerm = sheath * uSheathVisible * uSheathBrightness * branchBoost * energyBrightness * restrikeBrightness * connectedBranchBoost;
          float glowTerm = glow * uGlowVisible * uGlowBrightness * (branch ? branchBoost * branchGlow : 1.0) * (1.0 + (vEnergy - .42) * uEnergyGlowVariation) * restrikeBrightness * connectedBranchBoost;
          float outerMix = smoothstep(.18, .92, side);
          vec3 glowColor = mix(uGlowColor, uOuterGlowColor, outerMix);
          vec3 rgb = uCoreColor * coreTerm + uSheathColor * sheathTerm + glowColor * glowTerm;
          if (uDiagnostic > 14.5 && uDiagnostic < 15.5) {
            vec3 energyColor = mix(vec3(.05, .16, .95), vec3(1.0, .86, .22), smoothstep(.32, .92, vEnergy));
            gl_FragColor = vec4(energyColor * (.35 + vEnergy), 1.0); return;
          }
          if (uDiagnostic > 15.5 && uDiagnostic < 16.5) {
            vec3 frozenColor = uFrozen > .5 ? vec3(.18, 1.0, .62) : vec3(1.0, .16, .08);
            gl_FragColor = vec4(frozenColor * (.5 + vLife * .5), 1.0); return;
          }
          if (uDiagnostic > 13.5 && uDiagnostic < 14.5) rgb = mix(vec3(.18, .85, 1.0), vec3(1.0, .8, .25), branchProgress);
          float fade = branch ? uBranchFade : (vLayer > .5 ? uGlowFade : uBoltFade);
          // Brightness belongs to RGB; coverage, opacity and electrical energy
          // belong to alpha. Under SrcAlpha additive blending this applies each
          // multiplier once instead of squaring brightness or fade.
          float coverage = core * uCoreVisible * 0.95 + sheath * uSheathVisible * 0.72 + glow * uGlowVisible * uGlowOpacity;
          float alpha = clamp(coverage * vLife * uOpacity * energy * fade, 0.0, 1.0);
          if (alpha < 0.001) discard;
          if (uDiagnostic > 6.5 && uDiagnostic < 7.5) { gl_FragColor = vec4(max(rgb, vec3(0.0)), 1.0); return; }
          if (uDiagnostic > 7.5 && uDiagnostic < 8.5) { gl_FragColor = vec4(vec3(alpha), 1.0); return; }
          if (uDiagnostic > 8.5 && uDiagnostic < 9.5) { gl_FragColor = vec4(vUv.x, vUv.y, vLayer, 1.0); return; }
          // Additive blending uses SRC_ALPHA, ONE in Three.js. Keep RGB
          // unscaled and put electrical energy in alpha exactly once.
          gl_FragColor = vec4(rgb, alpha);
        }
      `}),this.mesh=new ut(this.geometry,this.material),this.mesh.name="ThunderBoltProceduralBeam",this.mesh.frustumCulled=!0,this.mesh.castShadow=!1,this.mesh.receiveShadow=!1;let r=(this.maxPrimaryBranches+this.maxSecondaryBranches)*2;this.markerPositions=new Float32Array(r*3),this.markerColors=new Float32Array(r*3);for(let a=0;a<r;a++){let o=a%2===0;this.markerColors.set(o?[1,.72,.12]:[.1,.9,1],a*3)}this.markerGeometry=new tt,this.markerGeometry.setAttribute("position",new q(this.markerPositions,3).setUsage(st)),this.markerGeometry.setAttribute("color",new q(this.markerColors,3)),this.markerGeometry.setDrawRange(0,0),this.markerMaterial=new Oe({size:.12,sizeAttenuation:!1,vertexColors:!0,transparent:!0,opacity:.95,depthTest:!0,depthWrite:!1,blending:Ds}),this.attachmentMarkers=new le(this.markerGeometry,this.markerMaterial),this.attachmentMarkers.name="ThunderBoltBranchAttachmentDiagnostics",this.attachmentMarkers.visible=!1,this.mesh.add(this.attachmentMarkers),this.previousPath=Array.from({length:this.maxSegments+1},()=>new y),this.targetPath=Array.from({length:this.maxSegments+1},()=>new y),this.currentPath=Array.from({length:this.maxSegments+1},()=>new y),this.primary=Array.from({length:this.maxPrimaryBranches},()=>({})),this.secondary=Array.from({length:this.maxSecondaryBranches},()=>({})),this.tmpA=new y,this.tmpB=new y,this.tmpC=new y,this.tmpD=new y,this.tmpE=new y,this.tmpF=new y,this.edgeL0=new y,this.edgeR0=new y,this.edgeL1=new y,this.edgeR1=new y,this.quadL0=new y,this.quadR0=new y,this.quadL1=new y,this.quadR1=new y,this.branchTangentBefore=new y,this.branchTangentAfter=new y,this.branchDirectionScratch=new y,this.branchSideScratch=new y,this.branchReferenceScratch=new y,this.lastRefresh=-1/0,this.transition=1,this.initialized=!1,this.lastTime=0,this.lastIntensity=0,this.lastProgress=1,this.frozen=!1,this.restrikeAmount=0,this.frozenPath=null,this.frozenPrimary=null,this.frozenSecondary=null,this.visualDirty=!1,this.fade=1,this.animationClock=0,this.pathClock=0,this.clockAdvanced=!1,this.generatedCount=0,this.generatedHeight=Number(t.proceduralBeamHeight??t.lightningHeight)||12,this.generatedShapeKey="",this.branchSerial=0,this.count=Math.round(t.proceduralBeamSegments),this.activePrimary=0,this.activeSecondary=0,this.basePrimaryCount=0,this.visiblePrimary=0,this.visibleSecondary=0,this.orphanedSecondaryBranches=0,this.maxBranchAttachmentError=0,this.parentAttachmentScratch=new y,this.actualAttachmentScratch=new y,this.branchDirectionSignature=this.readBranchDirectionSignature(t),this.branchLayoutVersion=0,this.uploadedBranchLayoutVersion=-1,this.lastBranchQuadCount=-1,this.updateBounds()}setGeometryAttributes(t){let e=(i,n)=>new q(i,n).setUsage(st);t.setAttribute("position",e(this.positions,3)),t.setAttribute("aCenter",e(this.centers,3)),t.setAttribute("aTangent",e(this.tangents,3)),t.setAttribute("aSide",e(this.sides,1)),t.setAttribute("aWidth",e(this.widths,1)),t.setAttribute("uv",e(this.uvs,2)),t.setAttribute("aKind",e(this.kinds,1)),t.setAttribute("aLife",e(this.lifetimes,1)),t.setAttribute("aLayer",e(this.layers,1)),t.setAttribute("aEnergyOrigin",e(this.energyOrigins,1))}ensureCapacity(t,e=!1){let i=z(Math.round(Number(t.proceduralBeamSegments)||64),8,192),n=z(Math.round(Number(t.proceduralPrimaryBranchCount)||0),0,32),s=z(Math.round(Number(t.proceduralSecondaryBranchCount)||0),0,64),r=Math.max(0,O(t.proceduralRestrikeBranchBoost,.35)),a=Math.min(32,n+Math.ceil(n*r)),o=Math.min(64,s+Math.ceil(s*r)),c=e?i!==this.maxSegments:i>this.maxSegments,l=e?a!==this.maxPrimaryBranches:a>this.maxPrimaryBranches,h=e?o!==this.maxSecondaryBranches:o>this.maxSecondaryBranches;if(!c&&!l&&!h)return;let u=[this.previousPath,this.targetPath,this.currentPath],f=x=>Array.from({length:Math.max(x.length,i+1)},(v,S)=>x[S]||new y);this.maxSegments=e?i:Math.max(this.maxSegments,i),this.maxPrimaryBranches=e?a:Math.max(this.maxPrimaryBranches,a),this.maxSecondaryBranches=e?o:Math.max(this.maxSecondaryBranches,o),this.quadCapacity=this.maxSegments*2+this.maxPrimaryBranches*this.maxPrimarySteps+this.maxSecondaryBranches*this.maxSecondarySteps,this.positions=new Float32Array(this.quadCapacity*4*3),this.centers=new Float32Array(this.quadCapacity*4*3),this.tangents=new Float32Array(this.quadCapacity*4*3),this.sides=new Float32Array(this.quadCapacity*4),this.widths=new Float32Array(this.quadCapacity*4),this.uvs=new Float32Array(this.quadCapacity*4*2),this.kinds=new Float32Array(this.quadCapacity*4),this.lifetimes=new Float32Array(this.quadCapacity*4),this.layers=new Float32Array(this.quadCapacity*4),this.energyOrigins=new Float32Array(this.quadCapacity*4),this.geometry.dispose(),this.geometry=new tt,this.setGeometryAttributes(this.geometry);let p=new Uint16Array(this.quadCapacity*6);for(let x=0;x<this.quadCapacity;x++){let v=x*4,S=x*6;p.set([v,v+1,v+2,v+1,v+3,v+2],S)}this.geometry.setIndex(new q(p,1)),this.geometry.setDrawRange(0,0),this.mesh.geometry=this.geometry,this.previousPath=f(u[0]),this.targetPath=f(u[1]),this.currentPath=f(u[2]),this.primary.length=this.maxPrimaryBranches,this.secondary.length=this.maxSecondaryBranches;for(let x=0;x<this.primary.length;x++)this.primary[x]||={};for(let x=0;x<this.secondary.length;x++)this.secondary[x]||={};let m=this.markerGeometry,g=(this.maxPrimaryBranches+this.maxSecondaryBranches)*2;this.markerPositions=new Float32Array(g*3),this.markerColors=new Float32Array(g*3);for(let x=0;x<g;x++){let v=x%2===0;this.markerColors[x*3]=v?1:.05,this.markerColors[x*3+1]=v?.15:.85,this.markerColors[x*3+2]=v?.05:1}this.markerGeometry=new tt,this.markerGeometry.setAttribute("position",new q(this.markerPositions,3).setUsage(st)),this.markerGeometry.setAttribute("color",new q(this.markerColors,3)),this.markerGeometry.setDrawRange(0,0),m.dispose(),this.attachmentMarkers.geometry=this.markerGeometry,this.initialized=!1,this.lastBranchQuadCount=-1,this.uploadedBranchLayoutVersion=-1,this.updateBounds()}updateBounds(){let t=Math.max(.1,Number(this.config.proceduralBeamHeight??this.config.lightningHeight)||12),e=Math.max(0,Number(this.config.proceduralBeamDisplacement)||0)*2,i=t*Math.max(0,Number(this.config.proceduralBranchLength)||1)*.45,n=Math.max(.1,Number(this.config.proceduralGlowWidth)||1);this.geometry.boundingSphere=new j(new y(0,t*.5,0),t*.5+e+i+n)}markAttribute(t,e,i,n){n<=0||(t.clearUpdateRanges(),t.addUpdateRange(i*e,n*e),t.needsUpdate=!0)}generatePath(t){let e=this.config,i=z(Math.round(Number(e.proceduralBeamSegments)||64),8,this.maxSegments),n=Math.max(.1,Number(e.proceduralBeamHeight??e.lightningHeight)||12),s=Math.max(0,O(e.proceduralBeamDisplacement,1.2)),r=Math.max(.1,O(e.proceduralLargeDisplacementFrequency,O(e.proceduralDisplacementFrequency,1))),a=.18,o=Math.max(.1,O(e.proceduralMediumDisplacementFrequency,4)),c=.025,l=z(O(e.proceduralBeamIrregularity,.75),0,1),h=0;for(let u=0;u<=i;u++){let f=u/i,p=u===0?0:u===i?1:f+(Y(t,u+91)-.5)*.55/i;p=u===0?0:u===i?1:z(Math.max(h+.18/i,p),0,1),h=p;let m=Math.sin(Math.PI*p),g=z(Math.round(18/r),3,20),x=Math.floor(u/g),S=u%g/g,M=(1-S)*Y(t,x*2+1)+S*Y(t,x*2+2)-.5,b=(1-S)*Y(t,x*2+31)+S*Y(t,x*2+32)-.5,T=Math.sin(p*o*1.7+t*.17)*.1+Math.sin(p*o*3.1-t*.09)*.05,A=Math.cos(p*o*1.3-t*.11)*.1+Math.sin(p*o*3.8+t*.07)*.05,I=(Y(t+7,u*3+3)-.5)*.04,E=(Y(t+7,u*3+4)-.5)*.04,R=s*(.65+.35*l);this.targetPath[u].set((M*.72*R+T*a+I*c)*m,n*(1-p),(b*.72*R+A*a+E*c)*m)}this.targetPath[0].set(0,n,0),this.targetPath[i].set(0,0,0),this.count=i}spawnBranch(t,e,i,n=!1){let s=this.config,r=n?this.primary.slice(0,this.activePrimary).map((M,b)=>({parent:M,parentIndex:b})).filter(({parent:M})=>M.lifeFactor>.01&&M.growth>.08&&!M.retired):[];if(n&&!r.length)return t.life=0,t.orphaned=!0,!1;let a=this.branchSerial++,o=Number(s.randomSeed)+193*(n?7:3)+e*17+a*2.17;t.branchId=a+1,t.generation=(t.generation??0)+1,t.orphaned=!1,t.angle=Y(o,2)*Math.PI*2;let c=Math.max(.1,Number(s.proceduralBeamHeight??s.lightningHeight)||12),l=Number(s.proceduralBranchLength??s.proceduralBranchLengthMultiplier),h=Number.isFinite(l)?Math.max(0,l):1,u=z(O(s.proceduralBranchLengthVariation,.75),0,1),f=1-u*.35+Y(o,3)*(.7+u*.8),m=!n&&Y(o,41)<z(O(s.proceduralProminentBranchProbability,.18),0,1)?Math.max(1,O(s.proceduralProminentBranchLengthMultiplier,1.35)):1;t.length=(n?.055:.12)*c*Math.max(.1,h)*f*m;let g=Number(s.proceduralBranchSpread),x=Number.isFinite(g)?Math.max(0,g):1;t.seed=o,this.branchLayoutVersion++,t.steps=n?8+Math.floor(Y(o,5)*5):12+Math.floor(Y(o,5)*9),(!t.path||t.path.length!==t.steps+1)&&(t.path=Array.from({length:t.steps+1},()=>new y),t.staticSideOffsets=new Float32Array(t.steps+1),t.staticShapeKey="");let v=Math.max(.01,Number(s.proceduralBranchLifetimeMin)||.05),S=Math.max(v,Number(s.proceduralBranchLifetimeMax)||.25);if(t.life=v+Y(o,6)*(S-v),t.growthDuration=Math.max(.001,Number(n?s.proceduralSecondaryGrowthDuration:s.proceduralPrimaryGrowthDuration)||(n?.025:.045)),t.growth=0,t.lifeFactor=0,t.parentLifeFactor=1,t.birth=i,t.lastSpawn=i,n){let M=r[Math.floor(Y(o,8)*r.length)%r.length],b=M.parent;t.parent=M.parentIndex,t.parentBranchId=b.branchId,t.parentGeneration=b.generation,t.parentT=.24+Y(o,12)*.52,t.attachT=t.parentT,t.energyOrigin=z(b.energyOrigin+t.parentT*.12,0,1)}else{t.parent=-1,t.parentBranchId=null,t.parentGeneration=null;let M=Math.max(1,this.basePrimaryCount),b=Math.max(1,this.activePrimary-this.basePrimaryCount),T;if(e<this.basePrimaryCount)T=(e+Y(o,1)*.75)/M;else{let A=e-this.basePrimaryCount;T=((b>0?(A+.5)/b:.5)+.5/M+(Y(o,1)-.5)*.5/b)%1}t.attachT=.08+T*.84,t.origin=Math.round(t.attachT*this.count),t.energyOrigin=t.attachT}return this.updateBranchDirection(t,n),!0}readBranchDirectionSignature(t){return[t.proceduralPrimaryDownwardBias,t.proceduralSecondaryDownwardBias,t.proceduralBranchMinAngle,t.proceduralBranchMaxAngle,t.proceduralUpwardProbability,t.proceduralSecondaryParentInfluence]}updateBranchDirection(t,e=!1){let i=this.config,n=z(O(e?i.proceduralSecondaryDownwardBias:i.proceduralPrimaryDownwardBias,e?.9:.85),0,1),s=z(O(i.proceduralBranchMinAngle,15),0,89)*Math.PI/180,r=z(O(i.proceduralBranchMaxAngle,55),s*180/Math.PI,89)*Math.PI/180,o=Math.acos(1-2*Y(t.seed,9))*(1-n)+(s+(r-s)*Y(t.seed,10))*n;Y(t.seed,11)<z(O(i.proceduralUpwardProbability,.03),0,1)&&(o=Math.PI-o);let c=new y(Math.sin(o)*Math.cos(t.angle),-Math.cos(o),Math.sin(o)*Math.sin(t.angle));if(e&&this.activePrimary>0){let u=this.getValidParent(t)?.direction||[0,-1,0];c.lerp(new y(...u),z(O(i.proceduralSecondaryParentInfluence,.65),0,1))}c.lengthSq()<1e-6&&c.set(0,-1,0),c.normalize(),t.direction=c.toArray();let l=Number(i.proceduralBranchSpread),h=Number.isFinite(l)?Math.max(0,l):1;t.rise=c.y*t.length*h}samplePath(t,e){let i=z(Math.floor(t),0,this.count-1),n=z(t-i,0,1),s=this.currentPath[i],r=this.currentPath[Math.min(this.count,i+1)];return e.copy(s).lerp(r,n),e}samplePathNormalized(t,e){return this.samplePath(z(t,0,1)*this.count,e)}getValidParent(t){let e=this.primary[t.parent];return e&&e.branchId===t.parentBranchId&&e.generation===t.parentGeneration&&e.lifeFactor>.001&&!e.retired?e:null}sampleBranch(t,e,i){if(!t.path?.length)return i.set(0,0,0);let n=t.path.length-1,s=z(e,0,1)*n,r=Math.min(n-1,Math.floor(s));return i.copy(t.path[r]).lerp(t.path[r+1],s-r)}sampleSecondary(t,e,i){return!this.getValidParent(t)||t.orphaned?i.set(0,0,0):this.sampleBranch(t,e,i)}buildBranchPath(t,e,i){if(!t.path?.length)return;let n,s;if(e){let g=this.getValidParent(t);if(!g){t.orphaned=!0,t.lifeFactor=0;return}n=this.sampleBranch(g,t.parentT,this.tmpA),s=this.branchTangent(g,t.parentT,!1,this.tmpB)}else{n=this.samplePathNormalized(t.attachT,this.tmpA);let g=this.samplePathNormalized(Math.max(0,t.attachT-.01),this.tmpB),x=this.samplePathNormalized(Math.min(1,t.attachT+.01),this.tmpC);s=this.tmpB.subVectors(x,g).normalize()}let r=this.tmpD.set(...t.direction||[0,-1,0]),a=e?z(O(this.config.proceduralSecondaryParentInfluence,.65),0,1):.16;r.lerp(s,a).normalize();let o=Math.abs(r.y)<.92?this.branchReferenceScratch.set(0,1,0):this.branchReferenceScratch.set(1,0,0),c=this.branchSideScratch.crossVectors(r,o).normalize(),l=this.tmpE.crossVectors(r,c).normalize(),h=z(O(this.config.proceduralBranchIrregularity,.8),0,2),u=Math.max(0,O(this.config.proceduralBranchMotionStrength,.25)),f=Math.max(0,O(this.config.proceduralBranchMotionSpeed,5)),p=z(O(this.config.proceduralBranchTipTurbulence,.65),.05,2),m=`${t.seed}|${t.steps}|${t.length}|${h}`;if(!t.staticSideOffsets||t.staticSideOffsets.length!==t.path.length||t.staticShapeKey!==m){t.staticSideOffsets=new Float32Array(t.path.length);for(let g=0;g<t.path.length;g++){let x=g/(t.path.length-1);t.staticSideOffsets[g]=(hi(x*5.2,t.seed*.013,t.seed)*.13+hi(x*13.4,t.seed*.021,t.seed+3)*.055)*t.length*h}t.staticShapeKey=m}for(let g=0;g<t.path.length;g++){let x=g/(t.path.length-1),v=Math.pow(x,p),S=1+this.restrikeAmount*Math.max(0,O(this.config.proceduralRestrikeTurbulenceBoost,.3)),M=(hi(x*6.2-i*f,i*f*.31+t.seed*.01,t.seed+7)*.72+hi(x*12.5-i*f*1.6,i*f*.19+t.seed*.017,t.seed+13)*.28)*u*S*t.length*.19,b=hi(x*8.1-i*f*1.2,i*f*.27+t.seed*.011,t.seed+23)*u*S*t.length*.1,T=t.path[g].copy(n).addScaledVector(r,t.length*x);T.addScaledVector(c,(t.staticSideOffsets[g]+M)*v),T.addScaledVector(l,b*v),T.y=Math.max(0,T.y)}t.directionCurrent=r.toArray(),t.energyOrigin=e?z(this.primary[t.parent].energyOrigin+t.parentT*.12,0,1):t.attachT}writeVertex(t,e,i,n,s,r,a,o,c=0,l=1,h=0,u=0,f=0,p=0){let m=t*3;this.positions[m]=e,this.positions[m+1]=i,this.positions[m+2]=n,this.centers[m]=e,this.centers[m+1]=i,this.centers[m+2]=n,this.tangents[m]=c,this.tangents[m+1]=l,this.tangents[m+2]=h,this.sides[t]=s===0?1:-1,this.widths[t]=u;let g=t*2;this.uvs[g]=s,this.uvs[g+1]=r,this.kinds[t]=a,this.lifetimes[t]=o,this.layers[t]=f,this.energyOrigins[t]=p}writeCenterQuad(t,e,i,n,s,r,a,o,c=0,l=null,h=null,u=n,f=0){let p=t*4,m=i.x-e.x,g=i.y-e.y,x=i.z-e.z,v=Math.hypot(m,g,x)||1,S=m/v,M=g/v,b=x/v,T=l||{x:S,y:M,z:b},A=h||T,I=Math.max(.001,n*.5),E=Math.max(.001,u*.5);this.writeVertex(p,e.x,e.y,e.z,0,a,s,r,T.x,T.y,T.z,I,c,f),this.writeVertex(p+1,e.x,e.y,e.z,1,a,s,r,T.x,T.y,T.z,I,c,f),this.writeVertex(p+2,i.x,i.y,i.z,0,o,s,r,A.x,A.y,A.z,E,c,f),this.writeVertex(p+3,i.x,i.y,i.z,1,o,s,r,A.x,A.y,A.z,E,c,f)}branchTangent(t,e,i,n){let s=1/Math.max(2,t.steps||2);return i?(this.sampleSecondary(t,Math.max(0,e-s),this.branchTangentBefore),this.sampleSecondary(t,Math.min(1,e+s),this.branchTangentAfter)):(this.sampleBranch(t,Math.max(0,e-s),this.branchTangentBefore),this.sampleBranch(t,Math.min(1,e+s),this.branchTangentAfter)),n.subVectors(this.branchTangentAfter,this.branchTangentBefore),n.lengthSq()<1e-8&&n.set(...t.direction||[0,-1,0]),n.normalize()}writeRibbonQuad(t,e,i,n,s,r,a,o,c,l=0,h=null,u=null){let f=t*4,p=(e.x+i.x)*.5,m=(e.y+i.y)*.5,g=(e.z+i.z)*.5,x=(n.x+s.x)*.5,v=(n.y+s.y)*.5,S=(n.z+s.z)*.5,M=Math.hypot(x-p,v-m,S-g)||1,b=(x-p)/M,T=(v-m)/M,A=(S-g)/M,I=Math.hypot(e.x-i.x,e.y-i.y,e.z-i.z)*.5,E=Math.hypot(n.x-s.x,n.y-s.y,n.z-s.z)*.5,R=h||{x:b,y:T,z:A},D=u||R;this.writeVertex(f,p,m,g,0,o,r,a,R.x,R.y,R.z,I,l),this.writeVertex(f+1,p,m,g,1,o,r,a,R.x,R.y,R.z,I,l),this.writeVertex(f+2,x,v,S,0,c,r,a,D.x,D.y,D.z,E,l),this.writeVertex(f+3,x,v,S,1,c,r,a,D.x,D.y,D.z,E,l)}tangentAt(t,e){let i=z(Math.floor(t),0,this.count),n=this.currentPath[Math.max(0,i-1)],s=this.currentPath[Math.min(this.count,i+1)];return e.set(s.x-n.x,s.y-n.y,s.z-n.z).normalize(),e}smoothedTangentAt(t,e){let i=z(Math.floor(t),0,this.count),n=this.smoothedPathPoint(Math.max(0,i-1),this.tmpE),s=this.smoothedPathPoint(Math.min(this.count,i+1),this.tmpF);return e.set(s.x-n.x,s.y-n.y,s.z-n.z).normalize(),e}mainEdge(t,e,i){let n=this.currentPath[t],s=this.currentPath[Math.max(0,t-1)],r=this.currentPath[Math.min(this.count,t+1)],a=r.x-s.x,o=r.y-s.y,c=r.z-s.z,l=Math.hypot(a,o,c)||1;a/=l,o/=l,c/=l;let h=Math.abs(o)<.95?0:1,u=Math.abs(o)<.95?1:0,f=0,p=u*c-f*o,m=f*a-h*c,g=h*o-u*a,x=Math.hypot(p,m,g)||1;p/=x,m/=x,g/=x;let v=this.config,S=Math.max(.05,Number(v.proceduralMinimumThickness)||.55),M=Math.max(S,Number(v.proceduralMaximumThickness)||1.25),b=z(Number(v.proceduralThicknessVariation??v.proceduralWidthVariation)||0,0,1),T=.5+.5*Math.sin(t*.12+Number(v.randomSeed)*.19),A=.5+.5*Math.sin(t*.31+Number(v.randomSeed)*.71),I=T*(1-b)+A*b,E=S+(M-S)*I,R=Math.max(.001,E*.5);i.set(n.x+p*R*e,n.y+m*R*e,n.z+g*R*e)}smoothedPathPoint(t,e){let i=z(Math.floor(t),0,this.count);return i<=0||i>=this.count?e.copy(this.currentPath[i]):e.copy(this.currentPath[i-1]).multiplyScalar(.2).addScaledVector(this.currentPath[i],.6).addScaledVector(this.currentPath[i+1],.2)}updateGeometry(t,e,i,n=!1,s=!0){let r=globalThis.__particlePreviewPerformanceEnabled===!0,a=r?performance.now():0;if(this.lastGeometryUpdateMs=0,this.frozen)return;let o=this.config,c=Math.max(1,Math.ceil(this.count*ft(i))),l=this.animationClock,h=o.proceduralBranchEnabled!==!1,u=h?z(Math.round(Number(o.proceduralPrimaryBranchCount)||0),0,this.maxPrimaryBranches):0,f=h&&u>0?z(Math.round(Number(o.proceduralSecondaryBranchCount)||0),0,this.maxSecondaryBranches):0,p=Math.min(this.maxPrimaryBranches-u,Math.ceil(u*Math.max(0,O(o.proceduralRestrikeBranchBoost,.35)))),m=Math.min(this.maxSecondaryBranches-f,Math.ceil(f*Math.max(0,O(o.proceduralRestrikeBranchBoost,.35))));this.activePrimary=u+p,this.activeSecondary=f+m,this.basePrimaryCount=u,this.visiblePrimary=0,this.visibleSecondary=0,this.orphanedSecondaryBranches=0,this.maxBranchAttachmentError=0;let g=1/Math.max(.1,Number(o.proceduralBranchRegenerationFrequency)||5);for(let w=0;w<this.activePrimary;w++){let _=this.primary[w],L=w>=u,G=Math.ceil(u*Math.max(0,O(o.proceduralRestrikeBranchBoost,.35))*this.restrikeAmount),U=!L||this.restrikeAmount>.08&&w<u+G,F=_.branchId==null,W=n&&(!L||this.restrikeAmount>.08)&&_.retired&&this.clockAdvanced&&l-(_.lastSpawn??-1/0)>=g;if(!U&&F||((F||W)&&this.spawnBranch(_,w,l,!1),!_.branchId))continue;let Z=ft((l-_.birth)/Math.max(.01,_.life));if(_.growth=this.frozen?_.frozenGrowth??_.growth??0:ft((l-_.birth)/Math.max(.001,_.growthDuration||.045)),_.lifeFactor=this.frozen?_.frozenLife??0:Math.min(1,Z*8)*Math.min(1,(1-Z)*8),_.retired=this.frozen?_.retired:Z>=1,_.origin=Math.round(z(_.attachT,0,1)*this.count),s&&this.buildBranchPath(_,!1,l),_.lifeFactor>.01&&_.growth>0&&this.visiblePrimary++,s){let $=this.samplePathNormalized(_.attachT,this.parentAttachmentScratch),bt=this.sampleBranch(_,0,this.actualAttachmentScratch);this.maxBranchAttachmentError=Math.max(this.maxBranchAttachmentError,$.distanceTo(bt))}}for(let w=0;w<this.activeSecondary;w++){let _=this.secondary[w],L=w>=f,G=Math.ceil(f*Math.max(0,O(o.proceduralRestrikeBranchBoost,.35))*this.restrikeAmount),U=!L||this.restrikeAmount>.08&&w<f+G,F=_.branchId==null?null:this.getValidParent(_);_.branchId!=null&&!F&&(_.lifeFactor=0,_.life=0,_.branchId=null,_.parentBranchId=null,_.parentGeneration=null,_.parent=-1,_.orphaned=!1);let W=_.branchId==null,Z=n&&(!L||this.restrikeAmount>.08)&&!W&&this.clockAdvanced&&(_.orphaned||_.retired&&l-(_.lastSpawn??-1/0)>=g);if(!U&&W||!U&&_.retired)continue;if((W||Z)&&this.spawnBranch(_,w,l,!0)&&(F=this.getValidParent(_)),F=this.getValidParent(_),!_.branchId||!F){_.lifeFactor=0,_.branchId!=null&&_.orphaned&&this.orphanedSecondaryBranches++;continue}let $=ft((l-_.birth)/Math.max(.01,_.life));_.growth=this.frozen?_.frozenGrowth??_.growth??0:ft((l-_.birth)/Math.max(.001,_.growthDuration||.025)),_.retired=this.frozen?_.retired:$>=1;let bt=z((F.growth-_.parentT)/.08,0,1);_.parentLifeFactor=F.lifeFactor*bt;let Pt=this.frozen?_.frozenLife??0:Math.min(1,$*9)*Math.min(1,(1-$)*9);if(_.lifeFactor=this.frozen?Pt:Pt*_.parentLifeFactor*(Number.isFinite(Number(o.proceduralSecondaryIntensity))?Math.max(0,Number(o.proceduralSecondaryIntensity)):.8),s&&this.buildBranchPath(_,!0,l),_.lifeFactor>.01&&_.growth>0&&this.visibleSecondary++,s){let Ht=this.sampleBranch(F,_.parentT,this.parentAttachmentScratch),Wt=this.sampleSecondary(_,0,this.actualAttachmentScratch);this.maxBranchAttachmentError=Math.max(this.maxBranchAttachmentError,Ht.distanceTo(Wt))}}if(!s){this.visualDirty=!0,r&&(this.lastGeometryUpdateMs=performance.now()-a);return}let x=0,v=w=>{let _=x++*3;this.markerPositions[_]=w.x,this.markerPositions[_+1]=w.y,this.markerPositions[_+2]=w.z};if(h&&o.proceduralDiagnostic==="branchAttachments"){for(let w=0;w<this.activePrimary;w++){let _=this.primary[w];!_.branchId||_.lifeFactor<=.001||(v(this.samplePathNormalized(_.attachT,this.tmpA)),v(this.sampleBranch(_,0,this.tmpB)))}for(let w=0;w<this.activeSecondary;w++){let _=this.secondary[w],L=this.getValidParent(_);!L||_.lifeFactor<=.001||(v(this.sampleBranch(L,_.parentT,this.tmpA)),v(this.sampleSecondary(_,0,this.tmpB)))}}this.attachmentMarkers.visible=o.proceduralDiagnostic==="branchAttachments",this.attachmentMarkers.visible?(this.markerGeometry.setDrawRange(0,x),this.markAttribute(this.markerGeometry.attributes.position,3,0,x)):this.markerGeometry.setDrawRange(0,0);let S=0;for(let w=0;w<this.count;w++){let _=this.currentPath[w],L=this.currentPath[w+1],G=w<c?1:0;this.mainEdge(w,1,this.edgeL0),this.mainEdge(w,-1,this.edgeR0),this.mainEdge(w+1,1,this.edgeL1),this.mainEdge(w+1,-1,this.edgeR1),this.tangentAt(w,this.tmpC),this.tangentAt(w+1,this.tmpD),this.writeRibbonQuad(S++,this.edgeL0,this.edgeR0,this.edgeL1,this.edgeR1,0,G,w/this.count,(w+1)/this.count,0,this.tmpC,this.tmpD)}let M=Math.max(.01,Number(o.proceduralGlowWidth)||1);for(let w=0;w<this.count;w++){let _=w<c?1:0;this.smoothedPathPoint(w,this.tmpA),this.smoothedPathPoint(w+1,this.tmpB),this.smoothedTangentAt(w,this.tmpC),this.smoothedTangentAt(w+1,this.tmpD),this.writeCenterQuad(S++,this.tmpA,this.tmpB,M,0,_,w/this.count,(w+1)/this.count,1,this.tmpC,this.tmpD)}let b=S,T=Math.max(.001,Number(o.proceduralPrimaryBranchThickness??o.proceduralBranchThickness??o.proceduralBranchWidthMultiplier)||.3),A=Math.max(.001,Number(o.proceduralSecondaryBranchThickness)||T*.45),I=Math.max(0,Number(o.proceduralBranchThicknessTaper)||1);for(let w=0;w<this.activePrimary;w++){let _=this.primary[w],L=ft(_.growth??0),G=_.lifeFactor??0;if(!(!_.branchId||_.origin>=c||G<=.001||L<=.001))for(let U=0;U<_.steps;U++){let F=U/_.steps,W=Math.min((U+1)/_.steps,L);if(F>=L)break;this.sampleBranch(_,F,this.tmpA),this.sampleBranch(_,W,this.tmpB),this.branchTangent(_,F,!1,this.tmpE),this.branchTangent(_,W,!1,this.tmpF);let Z=T*Math.pow(Math.max(.02,1-F),I),$=T*Math.pow(Math.max(.02,1-W),I);this.writeCenterQuad(S++,this.tmpA,this.tmpB,Z,1,G,F,W,0,this.tmpE,this.tmpF,$,_.energyOrigin)}}let E=S-b;for(let w=0;w<this.activeSecondary;w++){let _=this.secondary[w],L=ft(_.growth??0),G=_.lifeFactor??0;if(!(!_.branchId||!this.getValidParent(_)||G<=.001||L<=.001))for(let U=0;U<_.steps;U++){let F=U/_.steps,W=Math.min((U+1)/_.steps,L);if(F>=L)break;this.sampleSecondary(_,F,this.tmpA),this.sampleSecondary(_,W,this.tmpB),this.branchTangent(_,F,!0,this.tmpE),this.branchTangent(_,W,!0,this.tmpF);let Z=A*Math.pow(Math.max(.02,1-F),I),$=A*Math.pow(Math.max(.02,1-W),I);this.writeCenterQuad(S++,this.tmpA,this.tmpB,Z,2,G,F,W,0,this.tmpE,this.tmpF,$,_.energyOrigin)}}let R=S-b-E;this.mainBoltTriangles=b*2,this.primaryBranchTriangles=E*2,this.secondaryBranchTriangles=R*2,this.geometry.setDrawRange(0,S*6);let D=S*4;this.markAttribute(this.geometry.attributes.position,3,0,D),this.markAttribute(this.geometry.attributes.aCenter,3,0,D),this.markAttribute(this.geometry.attributes.aTangent,3,0,D),this.markAttribute(this.geometry.attributes.aSide,1,0,D),this.markAttribute(this.geometry.attributes.aWidth,1,0,D),this.markAttribute(this.geometry.attributes.aLife,1,0,D);let P=Math.max(0,S-b)*4;if(P&&(P!==this.lastBranchQuadCount||this.uploadedBranchLayoutVersion!==this.branchLayoutVersion)){let w=b*4;this.markAttribute(this.geometry.attributes.uv,2,w,P),this.markAttribute(this.geometry.attributes.aKind,1,w,P),this.markAttribute(this.geometry.attributes.aLayer,1,w,P),this.markAttribute(this.geometry.attributes.aEnergyOrigin,1,w,P),this.uploadedBranchLayoutVersion=this.branchLayoutVersion}this.lastBranchQuadCount=P,this.visualDirty=!1,r&&(this.lastGeometryUpdateMs=performance.now()-a)}updateAnimatedPath(){if(this.frozen){this.frozenPath&&this.currentPath.forEach((b,T)=>b.copy(this.frozenPath[T]));return}let t=this.config,e=this.animationClock,i=Number(t.proceduralMovementSpeed),n=Number(t.proceduralTurbulenceSpeed),s=(Number.isFinite(i)?Math.max(0,i):1)*(Number.isFinite(n)?Math.max(0,n):1),r=Math.max(0,O(t.proceduralElectricalTurbulence,1))*(1+this.restrikeAmount*Math.max(0,O(t.proceduralRestrikeTurbulenceBoost,.3))),a=Math.max(0,O(t.proceduralFlowSpeed,3))*s,o=Math.max(0,O(t.proceduralLargeDisplacementStrength,.45)),c=Math.max(.1,O(t.proceduralLargeDisplacementFrequency,O(t.proceduralDisplacementFrequency,1))),l=Math.max(0,O(t.proceduralLargeDisplacementSpeed,1.2)),h=Math.max(.1,O(t.proceduralChannelRefreshFrequency,10))*.1,u=Math.max(0,O(t.proceduralMediumDisplacementStrength,.65)),f=Math.max(.1,O(t.proceduralMediumDisplacementFrequency,4)),p=Math.max(0,O(t.proceduralMediumDisplacementSpeed,3)),m=Math.max(0,O(t.proceduralFineDisplacement,.12)),g=Math.max(.1,O(t.proceduralFineDisplacementFrequency,18)),x=Math.max(0,O(t.proceduralFineDisplacementSpeed,8)),v=z(O(t.proceduralBeamIrregularity,.75),0,1),S=Number(t.randomSeed)||0,M=Math.max(.1,Number(t.proceduralBeamHeight??t.lightningHeight)||12);for(let b=0;b<=this.count;b++){let T=this.previousPath[b],A=this.targetPath[b],I=b/this.count,E=Math.sin(Math.PI*I);if(this.currentPath[b].copy(T).lerp(A,this.transition),b>0&&b<this.count&&(o>0||u>0||m>0)){let R=b/this.count,D=this.pathClock*l*h,P=ze(R*c*2.4,D,S+101),w=ze(R*c*2.4,D+17.3,S+211),_=e*p,L=ze(R*f-e*a,_,S+307),G=ze(R*f*1.13-e*a*.87,_+9.1,S+401),U=e*x,F=ze(R*g-e*a*1.9,U,S+503),W=ze(R*g*1.07-e*a*2.2,U+5.7,S+601),Z=r*(.78+v*.44);this.currentPath[b].x+=(P*o+L*u+F*m)*Z*E,this.currentPath[b].z+=(w*o+G*u+W*m)*Z*E}}this.currentPath[0].set(0,M,0),this.currentPath[this.count].set(0,0,0)}update(t,e,i,n=1,s=0,r=!0){if(this.frozen)return;let a=this.config;this.lastTime=e,this.lastIntensity=i,this.lastProgress=n,this.restrikeAmount=ft(s);let o=Number(a.proceduralAnimationSpeed),c=Number.isFinite(o)?Math.max(0,o):1,l=Number(a.proceduralPathEvolutionSpeed),h=Number.isFinite(l)?Math.max(0,l):1,u=Math.max(0,t);this.animationClock+=u*c,this.pathClock+=u*c*h,this.clockAdvanced=u>0&&c>0,this.initialized||(this.generatePath(Number(a.randomSeed)),this.generatedShapeKey=[this.count,Number(a.proceduralBeamHeight??a.lightningHeight),a.randomSeed,a.proceduralBeamDisplacement,a.proceduralBeamIrregularity].join("|"),this.lastRefresh=this.pathClock,this.transition=1,this.currentPath.forEach((f,p)=>f.copy(this.targetPath[p])),this.initialized=!0),this.updateAnimatedPath(),this.generatedCount=this.count,this.generatedHeight=Math.max(.1,Number(a.proceduralBeamHeight??a.lightningHeight)||12),this.material.uniforms.uTime.value=this.animationClock,this.material.uniforms.uIntensity.value=i,this.material.uniforms.uRestrike.value=this.restrikeAmount,this.material.uniforms.uOpacity.value=Number(a.proceduralOverallOpacity??1)*Number(a.lightningOpacity??1)*Number(a.opacity??1),this.mesh.visible=a.lightningRenderMode==="procedural"&&a.proceduralBeamVisible!==!1&&a.visibility.mainLightning!==!1&&i>.002,this.updateGeometry(e,i,n,!0,r)}applySettings(t,e=!1){let i=this.generatedCount,n=this.generatedHeight,s=this.readBranchDirectionSignature(t),r=this.branchDirectionSignature&&s.some((u,f)=>u!==this.branchDirectionSignature[f]);if(this.branchDirectionSignature=s,this.config=t,this.ensureCapacity(t,e),this.updateBounds(),this.frozen)return;r&&this.initialized&&!this.frozen&&(this.primary.forEach(u=>{u.life>0&&this.updateBranchDirection(u,!1)}),this.secondary.forEach(u=>{u.life>0&&this.updateBranchDirection(u,!0)}));let a=Number(t.proceduralBeamHeight??t.lightningHeight),o=z(Math.round(Number(t.proceduralBeamSegments)||64),8,this.maxSegments),c=[o,a,t.randomSeed,t.proceduralBeamDisplacement,t.proceduralBeamIrregularity].join("|");(i!==o||n!==a||this.generatedShapeKey!==c)&&(this.generatePath(Number(t.randomSeed)),this.currentPath.forEach((u,f)=>u.copy(this.targetPath[f])),this.previousPath.forEach((u,f)=>u.copy(this.targetPath[f])),this.transition=1,this.generatedShapeKey=c);let l=this.material.uniforms;l.uCoreColor.value.set(t.proceduralCoreColor),l.uSheathColor.value.set(t.proceduralSheathColor),l.uGlowColor.value.set(t.proceduralGlowColor),l.uOuterGlowColor.value.set(t.proceduralOuterGlowColor??t.proceduralGlowColor),l.uCoreBrightness.value=t.proceduralCoreBrightness,l.uSheathBrightness.value=t.proceduralSheathBrightness,l.uGlowBrightness.value=t.proceduralGlowBrightness,l.uBranchBrightness.value=t.proceduralBranchBrightness,l.uPrimaryBranchBrightness.value=t.proceduralPrimaryBranchBrightness??t.proceduralBranchBrightness,l.uSecondaryBranchBrightness.value=t.proceduralSecondaryBranchBrightness??(Number(t.proceduralBranchBrightness)||1)*.4,l.uPrimaryGlowIntensity.value=t.proceduralPrimaryGlowIntensity??1,l.uSecondaryGlowIntensity.value=t.proceduralSecondaryGlowIntensity??.5,l.uPrimaryGlowWidth.value=t.proceduralPrimaryGlowWidth??.22,l.uSecondaryGlowWidth.value=t.proceduralSecondaryGlowWidth??.1,l.uBranchBrightnessFalloff.value=t.proceduralBranchBrightnessFalloff??1,l.uCoreWidth.value=t.proceduralCoreWidth,l.uSheathWidth.value=t.proceduralSheathWidth,l.uGlowWidth.value=t.proceduralGlowWidth,l.uGlowOpacity.value=t.proceduralGlowOpacity,l.uGlowSoftness.value=t.proceduralGlowSoftness,l.uPulseSpeed.value=t.proceduralPulseSpeed,l.uPulseStrength.value=t.proceduralPulseStrength,l.uFlickerStrength.value=t.proceduralFlickerStrength,l.uFlickerFrequency.value=t.proceduralFlickerSpeed??t.proceduralFlickerFrequency,l.uSurgeFrequency.value=t.proceduralSurgeFrequency,l.uSurgeIntensity.value=t.proceduralSurgeIntensity,l.uEnergyTravelSpeed.value=t.proceduralEnergyTravelSpeed??4,l.uEnergyConcentration.value=t.proceduralEnergyConcentration??.45,l.uEnergyBrightnessVariation.value=t.proceduralEnergyBrightnessVariation??.35,l.uEnergyWidthVariation.value=t.proceduralEnergyWidthVariation??.2,l.uEnergyGlowVariation.value=t.proceduralEnergyGlowVariation??.3,l.uRestrikeWidthBoost.value=t.proceduralRestrikeWidthBoost??.2,l.uRestrikeBrightness.value=t.proceduralRestrikeBrightness??.45,l.uRestrikeBranchBoost.value=t.proceduralRestrikeBranchBoost??.35,l.uParentEnergyInfluence.value=t.proceduralParentEnergyInfluence??.65,l.uBranchRootBrightness.value=t.proceduralBranchRootBrightness??.9,l.uBranchRootWidthMultiplier.value=t.proceduralBranchRootWidthMultiplier??1,l.uFrozen.value=this.frozen?1:0;let h={production:0,core:1,sheath:2,glow:3,channel:4,branches:5,wireframe:6,rgb:7,alpha:8,transverseUV:9,mainOnly:10,primaryOnly:11,secondaryOnly:12,complete:13,branchAttachments:14,energy:15,frozen:16}[t.proceduralDiagnostic]??0;l.uDiagnostic.value=h,this.material.wireframe=t.proceduralDiagnostic==="wireframe",this.material.blending=t.proceduralBlending==="normal"?ce:Ds,this.material.needsUpdate=!0,l.uCoreVisible.value=t.proceduralCoreVisible===!1?0:1,l.uSheathVisible.value=t.proceduralSheathVisible===!1?0:1,l.uGlowVisible.value=t.proceduralGlowVisible===!1?0:1,l.uPrimaryVisible.value=t.proceduralPrimaryVisible===!1||t.visibility?.branches===!1?0:1,l.uSecondaryVisible.value=t.proceduralSecondaryVisible===!1||t.visibility?.branches===!1||t.visibility?.subBranches===!1?0:1,l.uOpacity.value=Number(t.proceduralOverallOpacity??1)*Number(t.lightningOpacity??1)*Number(t.opacity??1),this.mesh.visible=t.lightningRenderMode==="procedural"&&t.proceduralBeamVisible!==!1&&t.visibility.mainLightning!==!1,this.initialized&&t.lightningRenderMode==="procedural"&&(this.updateAnimatedPath(),this.updateGeometry(this.lastTime,this.lastIntensity,this.lastProgress))}freeze(){if(this.frozen)return;this.initialized||this.update(0,this.lastTime,this.lastIntensity||1,this.lastProgress),this.frozen=!0,this.frozenTime=this.material.uniforms.uTime.value,this.frozenIntensity=this.material.uniforms.uIntensity.value,this.frozenOpacity=this.material.uniforms.uOpacity.value,this.material.uniforms.uFrozen.value=1,this.frozenPath=this.currentPath.map(e=>e.clone());let t=e=>e.map(i=>{let n={...i};return n.frozenLife=n.lifeFactor??0,n.frozenGrowth=n.growth??0,n.path=n.path?.map(s=>s.clone()),n});this.frozenPrimary=t(this.primary),this.frozenSecondary=t(this.secondary),this.fade=1,this.updateGeometry(this.lastTime,this.lastIntensity,this.lastProgress)}setFade(t){this.fade=ft(t),this.material.uniforms.uBoltFade.value=this.fade,this.material.uniforms.uBranchFade.value=this.fade,this.material.uniforms.uGlowFade.value=this.fade}setEndingFades({bolt:t=1,branches:e=1,glow:i=1}={}){this.material.uniforms.uBoltFade.value=ft(t),this.material.uniforms.uBranchFade.value=ft(e),this.material.uniforms.uGlowFade.value=ft(i),this.fade=Math.min(ft(t),ft(e),ft(i))}setPartVisible(t,e){let i=`procedural${t[0].toUpperCase()}${t.slice(1)}Visible`;i in this.config&&this.applySettings({...this.config,[i]:!!e})}reset(){this.initialized=!1,this.lastRefresh=-1/0,this.transition=1,this.lastTime=0,this.lastIntensity=0,this.lastProgress=1,this.animationClock=0,this.pathClock=0,this.clockAdvanced=!1,this.frozen=!1,this.restrikeAmount=0,this.material.uniforms.uRestrike.value=0,this.material.uniforms.uFrozen.value=0,this.frozenIntensity=null,this.frozenOpacity=null,this.frozenPath=null,this.frozenPrimary=null,this.frozenSecondary=null,this.fade=1,this.material.uniforms.uBoltFade.value=1,this.material.uniforms.uBranchFade.value=1,this.material.uniforms.uGlowFade.value=1,this.branchSerial=0,this.generatedShapeKey="",this.activePrimary=0,this.activeSecondary=0,this.visiblePrimary=0,this.visibleSecondary=0,this.orphanedSecondaryBranches=0,this.maxBranchAttachmentError=0;let t=e=>{e.branchId=null,e.generation=0,e.orphaned=!1,e.retired=!1,e.parent=-1,e.parentBranchId=null,e.parentGeneration=null,e.parentT=0,e.attachT=0,e.origin=0,e.seed=0,e.angle=0,e.direction=[0,-1,0],e.rise=0,e.length=0,e.life=0,e.lifeFactor=0,e.parentLifeFactor=1,e.growth=0,e.growthDuration=0,e.birth=0,e.lastSpawn=-1/0,e.energyOrigin=0,e.frozenLife=void 0,e.frozenGrowth=void 0,e.staticShapeKey=""};this.primary.forEach(t),this.secondary.forEach(t),this.currentPath.forEach(e=>e.set(0,0,0)),this.previousPath.forEach(e=>e.set(0,0,0)),this.targetPath.forEach(e=>e.set(0,0,0)),this.lifetimes.fill(0),this.markerGeometry.setDrawRange(0,0),this.geometry.attributes.aLife.needsUpdate=!0}dispose(){this.geometry.dispose(),this.material.dispose()}};var Ns=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},bn=class{constructor(t){this.config=t,this.capacity=Math.max(1,Math.floor(Number(t.sparkCount)||0)),this.randomSeed=Number(t.randomSeed)+719,this.positions=new Float32Array(this.capacity*3),this.sizes=new Float32Array(this.capacity),this.alpha=new Float32Array(this.capacity),this.seeds=new Float32Array(this.capacity*6);for(let i=0;i<this.capacity*6;i++)this.seeds[i]=Ns(this.randomSeed,i);let e=new tt;e.setAttribute("position",new q(this.positions,3).setUsage(st)),e.setAttribute("aSize",new q(this.sizes,1).setUsage(st)),e.setAttribute("aAlpha",new q(this.alpha,1).setUsage(st)),e.setDrawRange(0,0),this.geometry=e,this.material=new gt({transparent:!0,depthTest:!0,depthWrite:!1,blending:It,uniforms:{uColor:{value:new k("#aab7ff")},uBrightness:{value:t.sparkBrightness},uOpacity:{value:t.sparkOpacity},uStretch:{value:t.sparkStretch}},vertexShader:"attribute float aSize;attribute float aAlpha;uniform float uStretch;varying float vAlpha;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(240.0/(-mv.z))*mix(1.,uStretch,aAlpha);vAlpha=aAlpha;gl_Position=projectionMatrix*mv;}",fragmentShader:"uniform vec3 uColor;uniform float uBrightness;uniform float uOpacity;varying float vAlpha;void main(){vec2 q=gl_PointCoord-.5;float a=smoothstep(.5,.12,length(q));if(a<.01)discard;gl_FragColor=vec4(uColor*uBrightness,a*vAlpha*uOpacity);}"}),this.points=new le(e,this.material),this.points.frustumCulled=!0,this.activeCount=0,this.endingTime=null,this.endingAges=null,this.updateBounds()}ensureCapacity(t,e=!1){let i=Math.max(0,Math.floor(Number(t)||0));if(!e&&i<=this.capacity||e&&i===this.capacity)return;let n=Math.max(1,i),s=this.positions,r=this.sizes,a=this.alpha,o=this.seeds;this.capacity=n,this.positions=new Float32Array(n*3),this.sizes=new Float32Array(n),this.alpha=new Float32Array(n),this.seeds=new Float32Array(n*6),e||(this.positions.set(s),this.sizes.set(r),this.alpha.set(a),this.seeds.set(o));for(let c=0;c<this.seeds.length;c++)this.seeds[c]=Ns(this.randomSeed,c);this.geometry.setAttribute("position",new q(this.positions,3).setUsage(st)),this.geometry.setAttribute("aSize",new q(this.sizes,1).setUsage(st)),this.geometry.setAttribute("aAlpha",new q(this.alpha,1).setUsage(st)),this.endingAges=null}markActive(t,e,i){i&&(t.clearUpdateRanges(),t.addUpdateRange(0,i*e),t.needsUpdate=!0)}beginEnding(t){if(this.endingTime===null){this.endingTime=Math.max(0,Number(t)||0),this.endingAges=new Float32Array(this.capacity);for(let e=0;e<this.capacity;e++){let i=Math.max(.01,Number(this.config.sparkLifetime)||1.2);this.endingAges[e]=(this.endingTime*this.config.animationSpeed+this.seeds[e*6]*i)%i}this.endingCount=this.activeCount}}update(t,e,i,n=!0){let s=this.config;this.ensureCapacity(s.sparkCount);let r=Math.min(s.sparkCount,this.capacity),a=Math.min(r,Math.max(0,Math.floor(s.sparkEmissionRate*s.sparkLifetime)));i==="DISSIPATING"&&this.endingTime===null&&this.beginEnding(t),i!=="DISSIPATING"&&i!=="FINISHED"&&(this.endingTime=null,this.endingAges=null);let o=i==="GATHERING"?Math.floor(a*Math.min(1,t/Math.max(.001,s.descendingDuration))):i==="DISSIPATING"?Math.min(a,this.endingCount??this.activeCount):a,c=0;for(let l=0;l<r;l++){let h=l*6,u=Math.max(.01,Number(s.sparkLifetime)||1.2),f=i==="DISSIPATING"&&this.endingAges?this.endingAges[l]+Math.max(0,t-this.endingTime)*s.animationSpeed:(t*s.animationSpeed+this.seeds[h]*u)%u,p=Math.max(0,1-f/u);if(!(l<o&&p>0))continue;let g=c++;if(!n)continue;let x=s.sparkMinVelocity+this.seeds[h+1]*(s.sparkMaxVelocity-s.sparkMinVelocity),v=this.seeds[h+2]*Math.PI*2,S=f*x,M=s.groundOffset+.1+f*(x*(.45+this.seeds[h+3]*.55))-s.sparkGravity*f*f*.5;this.positions[l*3]=Math.cos(v)*S*(1+this.seeds[h+4]*.2),this.positions[l*3+1]=Math.max(s.groundOffset,M),this.positions[l*3+2]=Math.sin(v)*S*(1+this.seeds[h+5]*.2),this.positions[g*3]=this.positions[l*3],this.positions[g*3+1]=this.positions[l*3+1],this.positions[g*3+2]=this.positions[l*3+2],this.sizes[g]=s.sparkSize*(.7+this.seeds[h+4]*s.sparkSizeVariation),this.alpha[g]=p*e}this.activeCount=c,n&&(this.geometry.setDrawRange(0,c),this.markActive(this.geometry.attributes.position,3,c),this.markActive(this.geometry.attributes.aSize,1,c),this.markActive(this.geometry.attributes.aAlpha,1,c)),this.material.uniforms.uBrightness.value=s.sparkBrightness,this.material.uniforms.uOpacity.value=s.sparkOpacity,this.material.uniforms.uStretch.value=s.sparkStretch,this.points.visible=s.visibility?.sparks!==!1&&c>0}applySettings(t,e=!1){this.config=t,this.ensureCapacity(t.sparkCount,e);let i=Number(t.randomSeed)+719;if(i!==this.randomSeed){this.randomSeed=i;for(let n=0;n<this.seeds.length;n++)this.seeds[n]=Ns(i,n);this.endingAges=null}this.updateBounds(),this.material.uniforms.uBrightness.value=t.sparkBrightness,this.material.uniforms.uOpacity.value=t.sparkOpacity,this.material.uniforms.uStretch.value=t.sparkStretch,this.geometry.setDrawRange(0,Math.min(t.sparkCount,this.capacity))}updateBounds(){let t=Math.max(.01,Number(this.config.sparkLifetime)||1.2),e=Math.max(0,Number(this.config.sparkMaxVelocity)||0),i=t*e*1.25+Math.max(0,Number(this.config.sparkSize)||0),n=t*e+Math.max(0,Number(this.config.groundOffset)||0)+Math.max(0,Number(this.config.sparkSize)||0);this.geometry.boundingSphere=new j(new y(0,Number(this.config.groundOffset)||0,0),Math.hypot(i,n))}reset(){this.activeCount=0,this.endingTime=null,this.endingAges=null,this.endingCount=0,this.alpha.fill(0),this.geometry.setDrawRange(0,0),this.markActive(this.geometry.attributes.aAlpha,1,this.capacity)}dispose(){this.geometry.dispose(),this.material.dispose()}};var ui=d=>Math.max(0,Math.min(1,d));function Bs(d,t,e=It){let i=new Le({map:d,color:t,transparent:!0,depthTest:!0,depthWrite:!1,blending:e,opacity:0}),n=new ti(i);return n.frustumCulled=!0,n}function ac(d){let t=[],e=[],i=[],n=[],s=[],r=[],a=[];for(let h=0;h<5;h++)for(let[u,f]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])t.push(u,0,f),e.push(-1e6),i.push(.35),n.push(0),s.push(1),r.push(h*.193+.17),a.push(0);let o=new tt;o.setAttribute("position",new it(t,3)),o.setAttribute("aBirth",new it(e,1)),o.setAttribute("aLife",new it(i,1)),o.setAttribute("aStrength",new it(n,1)),o.setAttribute("aRadiusScale",new it(s,1)),o.setAttribute("aSeed",new it(r,1)),o.setAttribute("aEnabled",new it(a,1));let c=new gt({transparent:!0,depthTest:!0,depthWrite:!1,blending:It,side:zt,uniforms:{uTime:{value:0},uColor:{value:new k(d.shockwaveColor)},uBrightness:{value:d.shockwaveBrightness},uOpacity:{value:d.shockwaveOpacity},uStartRadius:{value:d.shockwaveStartRadius},uMaxRadius:{value:d.shockwaveMaxRadius},uSpeed:{value:d.shockwaveExpansionSpeed},uThickness:{value:d.shockwaveRingThickness},uSoftness:{value:d.shockwaveEdgeSoftness},uTurbulence:{value:d.shockwaveEdgeTurbulence}},vertexShader:"attribute float aBirth,aLife,aStrength,aRadiusScale,aSeed,aEnabled;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;uniform float uTime,uMaxRadius;void main(){vLocal=position.xz;vAge=max(0.,uTime-aBirth);vLife=aLife;vStrength=aStrength;vRadiusScale=aRadiusScale;vSeed=aSeed;vEnabled=aEnabled;vec3 p=vec3(position.x*uMaxRadius,0.,position.z*uMaxRadius);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",fragmentShader:"uniform float uTime,uBrightness,uOpacity,uStartRadius,uMaxRadius,uSpeed,uThickness,uSoftness,uTurbulence;uniform vec3 uColor;varying vec2 vLocal;varying float vAge,vLife,vStrength,vRadiusScale,vSeed,vEnabled;void main(){if(vEnabled<.5||vAge>=vLife)discard;float p=clamp(vAge/vLife,0.,1.);float a=atan(vLocal.y,vLocal.x);float n=sin(a*7.+vSeed*31.)*.55+sin(a*13.-vSeed*17.)*.3;float maxRing=max(0.,(uMaxRadius-uTurbulence)*vRadiusScale);float r=min(maxRing,(uStartRadius+vAge*uSpeed)*vRadiusScale);float d=abs(length(vLocal)*uMaxRadius-r-n*uTurbulence*vRadiusScale);float thickness=uThickness*(1.-.65*p);float band=1.-smoothstep(thickness*.5,thickness*.5+uSoftness,d);float fade=pow(1.-p,1.25);float alpha=band*fade*uOpacity*vStrength;if(alpha<.002)discard;gl_FragColor=vec4(uColor*uBrightness*vStrength*band*fade,alpha);}"}),l=new ut(o,c);return l.name="Ground impact shockwaves",l.frustumCulled=!0,o.boundingSphere=new j(new y,Number(d.shockwaveMaxRadius)+Number(d.shockwaveEdgeTurbulence)+.25),l.visible=!1,{mesh:l,geometry:o,material:c,births:o.attributes.aBirth.array,lives:o.attributes.aLife.array,strengths:o.attributes.aStrength.array,radiusScales:o.attributes.aRadiusScale.array,enabled:o.attributes.aEnabled.array,capacity:5,nextSlot:0}}var En=class{constructor(t,e,i=null){this.config=t,this.group=new ht,this.lightingGroup=new ht,this.initialFlashGroup=new ht,this.initialFlashGroup.name="ThunderBolt initial impact flash",this.flash=Bs(e.impact,t.impactFlashCoreColor),this.flashGlow=Bs(e.glow,t.impactFlashGlowColor),this.shockwaveState=ac(t),this.shockwave=this.shockwaveState.mesh,this.plasma=Bs(e.glow,t.impactFlashGlowColor),this.initialFlashGroup.add(this.flashGlow,this.flash),this.group.add(this.shockwave,this.initialFlashGroup,this.plasma),this.impactLight={color:new k(t.impactLightColor),intensity:0,visible:!1},this.upperLight={color:new k(t.upperLightColor),intensity:0,visible:!1},this.lightManager=i,this.lightIds={impact:`impact-${Math.random().toString(36).slice(2)}`,upper:`upper-${Math.random().toString(36).slice(2)}`},this.lightPosition=new y,this.upperLightPosition=new y,this.lightRequests={impact:{id:this.lightIds.impact,category:"impact",position:this.lightPosition,boundsRadius:t.impactLightDistance},upper:{id:this.lightIds.upper,category:"upper",position:this.upperLightPosition,boundsRadius:t.upperLightDistance}},this.lastIntensity=0,this.initialBurstTime=1/0,this.lastRestrike=0,this.lastUpdate={time:0,intensity:0,phase:"IDLE",phaseTime:0,restrike:0}}triggerInitialBurst(t){this.initialBurstTime=t,this.config.shockwaveEnabled!==!1&&this.spawnShockwave(t,1,!0)}spawnShockwave(t,e=1,i=!1){let n=this.shockwaveState,r=n.nextSlot++%n.capacity*6,a=Math.max(.04,Number(this.config.shockwaveLifetime)||.35),o=i?1:Math.max(0,Number(this.config.shockwaveRestrikeBrightnessMultiplier)||.65),c=i?1:Math.max(0,Number(this.config.shockwaveRestrikeRadiusMultiplier)||.62);for(let l=r;l<r+6;l++)n.births[l]=t,n.lives[l]=a,n.strengths[l]=Math.max(0,e)*o,n.radiusScales[l]=c,n.enabled[l]=1;["aBirth","aLife","aStrength","aRadiusScale","aEnabled"].forEach(l=>{n.geometry.attributes[l].needsUpdate=!0})}reset(){this.lightManager?.release(this.lightIds.impact),this.lightManager?.release(this.lightIds.upper),this.initialBurstTime=1/0,this.lastIntensity=0,this.lastRestrike=0,this.shockwaveState.enabled.fill(0),this.shockwaveState.geometry.attributes.aEnabled.needsUpdate=!0,this.shockwave.visible=!1}update(t,e,i,n=t,s=0,r=0){this.lastUpdate={time:t,intensity:e,phase:i,phaseTime:n,restrike:s};let a=this.config,o=i==="FORMING"?n:i==="GATHERING"?0:1,c=i==="FORMING"?Math.max(0,1-o/Math.max(.001,a.flashDuration)):0,l=i==="FORMING"?Math.min(1,o/Math.max(.001,a.flashDuration)):i==="SUSTAINED"?.85:e,h=Number.isFinite(this.initialBurstTime)?Math.max(0,t-this.initialBurstTime):1/0,u=Math.max(.01,Number(a.impactFlashInitialDuration)||.18),f=h<u?Math.pow(1-h/u,1.35):0,p=i==="DISSIPATING"?1-ui(n/Math.max(.01,Number(a.impactFlashEndingFadeDuration)||.24)):1,m=a.impactFlashEnabled!==!1&&a.visibility?.impactFlash!==!1,g=Math.max(0,Number(a.impactFlashInitialRadius)||0),x=Math.max(0,Number(a.impactFlashExpansionSpeed)||0),v=Number.isFinite(h)?g*(1+h*x):0;this.flash.material.opacity=m?ui(f*e*Math.max(0,Number(a.impactFlashInitialBrightness)||0)*.1*p):0,this.flashGlow.material.opacity=m?ui(f*e*Math.max(0,Number(a.impactFlashInitialBrightness)||0)*.055*p):0,this.flash.scale.setScalar(Math.max(.001,v*2)),this.flashGlow.scale.setScalar(Math.max(.001,v*Math.max(1,Number(a.impactFlashGlowSoftness)||1)*2)),this.initialFlashGroup.visible=m&&f>.002&&p>.002,i==="SUSTAINED"&&a.shockwaveRestrikesEnabled!==!1&&this.lastRestrike<=.55&&s>.55&&a.shockwaveEnabled!==!1&&this.spawnShockwave(t,s,!1),this.lastRestrike=s;let S=this.shockwaveState,M=S.material.uniforms;M.uTime.value=t,M.uColor.value.set(a.shockwaveColor),M.uBrightness.value=Math.max(0,Number(a.shockwaveBrightness)||0),M.uOpacity.value=Math.max(0,Number(a.shockwaveOpacity)||0),M.uStartRadius.value=Math.max(0,Number(a.shockwaveStartRadius)||0),M.uMaxRadius.value=Math.max(.05,Number(a.shockwaveMaxRadius)||3.2)*Math.max(.01,Number(a.shockwaveRadiusMultiplier)||1),M.uSpeed.value=Math.max(0,Number(a.shockwaveExpansionSpeed)||0),M.uThickness.value=Math.max(.005,Number(a.shockwaveRingThickness)||.16),M.uSoftness.value=Math.max(.001,Number(a.shockwaveEdgeSoftness)||.12),M.uTurbulence.value=Math.max(0,Number(a.shockwaveEdgeTurbulence)||0),this.shockwave.geometry.boundingSphere=new j(new y,M.uMaxRadius.value+M.uTurbulence.value+.25),this.shockwave.position.set(0,Number(a.shockwaveGroundOffset)||0,0),this.shockwave.visible=a.shockwaveEnabled!==!1&&a.visibility?.shockwave!==!1&&S.enabled.some((G,U)=>G>.5&&t-S.births[U]<S.lives[U]);let b=i==="DISSIPATING"?1-ui(n/Math.max(.01,Number(a.impactFlashEndingFadeDuration)||.24)):1,T=1+Math.sin(t*Math.max(0,Number(a.impactFlashPulseSpeed)||0))*Math.max(0,Number(a.impactFlashPulseIntensity)||0)+s*Math.max(0,Number(a.impactFlashRestrikeResponseStrength)||0),A=Math.max(0,Number(a.impactFlashSustainedRadius)||0),E=(i==="FORMING"||i==="SUSTAINED"||i==="DESTABILIZING"||i==="DISSIPATING")&&a.impactFlashEnabled!==!1&&a.visibility?.plasmaGlow!==!1&&e>.002&&b>.002;this.plasma.material.opacity=E?ui(Math.max(0,Number(a.impactFlashSustainedBrightness)||0)*.12*e*T*b):0,this.plasma.scale.setScalar(Math.max(.001,A*2*(1+.045*Math.sin(t*Math.max(0,Number(a.impactFlashPulseSpeed)||0))))),this.plasma.visible=E;let R=a.lightingEnabled&&a.visibility?.environmentalLighting!==!1,D=R&&a.impactPointLightEnabled!==!1,P=R&&a.upperPointLightEnabled===!0;this.lightingGroup.visible=R,this.impactLight.visible=D,this.upperLight.visible=P;let w=1-a.impactLightFlickerStrength*(.5+.5*Math.sin(t*a.impactLightFlickerSpeed)),_=1+s*Math.max(0,Number(a.impactFlashRestrikeResponseStrength)||0)*.45+f*.4;this.impactLight.intensity=D?a.impactLightIntensity*e*w*_:0,this.upperLight.intensity=P?a.upperLightIntensity*e*(1-a.upperLightFlickerStrength*(.5+.5*Math.sin(t*a.upperLightFlickerSpeed))):0,this.group.getWorldPosition(this.lightPosition),this.upperLightPosition.copy(this.lightPosition).y+=a.upperLightHeightOffset;let L=i!=="IDLE"&&i!=="FINISHED";this.lightManager&&(L&&D?(Object.assign(this.lightRequests.impact,{position:this.lightPosition,color:a.impactLightColor,intensity:this.impactLight.intensity,distance:a.impactLightDistance,boundsRadius:a.impactLightDistance}),this.lightManager.request(this.lightRequests.impact)):this.lightManager.release(this.lightIds.impact),L&&P?(Object.assign(this.lightRequests.upper,{position:this.upperLightPosition,color:a.upperLightColor,intensity:this.upperLight.intensity,distance:a.upperLightDistance,boundsRadius:a.upperLightDistance}),this.lightManager.request(this.lightRequests.upper)):this.lightManager.release(this.lightIds.upper)),this.flash.position.set(0,a.groundOffset+.04,0),this.flashGlow.position.set(0,a.groundOffset+.04,0),this.plasma.position.set(0,a.groundOffset+.04,0),this.lastIntensity=e}applySettings(t){this.config=t,this.impactLight.color.set(t.impactLightColor),this.upperLight.color.set(t.upperLightColor),this.flash.material.color.set(t.impactFlashCoreColor),this.flashGlow.material.color.set(t.impactFlashGlowColor),this.shockwaveState.material.uniforms.uColor.value.set(t.shockwaveColor),this.plasma.material.color.set(t.impactFlashGlowColor),this.lightRequests.impact.boundsRadius=t.impactLightDistance,this.lightRequests.upper.boundsRadius=t.upperLightDistance,this.impactLight.visible=t.lightingEnabled&&t.impactPointLightEnabled!==!1&&t.visibility?.environmentalLighting!==!1,this.upperLight.visible=t.lightingEnabled&&t.upperPointLightEnabled===!0&&t.visibility?.environmentalLighting!==!1,this.lightingGroup.visible=t.lightingEnabled&&t.visibility?.environmentalLighting!==!1;let e=this.lastUpdate;this.update(e.time,e.intensity,e.phase,e.phaseTime,e.restrike)}dispose(){this.lightManager?.release(this.lightIds.impact),this.lightManager?.release(this.lightIds.upper),this.group.traverse(t=>{t.material?.dispose?.()}),this.shockwaveState.geometry.dispose()}};var oc=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},wn=class{constructor({texture:t,count:e,grid:i=[1,1],color:n="#fff",opacity:s=.7,brightness:r=1,useTextureColor:a=!1,colorVariation:o=0,mode:c=0,shadingInfluence:l=.4,edgeSoftness:h=1,randomSeed:u}){this.texture=t,this.grid=i,this.randomSeed=u,this.count=0,this.geometry=new ri,this.geometry.setAttribute("position",new it([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3)),this.geometry.setAttribute("uv",new it([0,0,1,0,1,1,0,1],2)),this.geometry.setIndex([0,1,2,0,2,3]),this.offset=new Float32Array(0),this.scale=new Float32Array(0),this.rotation=new Float32Array(0),this.frame=new Float32Array(0),this.life=new Float32Array(0),this.variation=new Float32Array(0),this.resize(e),this.material=new gt({transparent:!0,depthWrite:!1,depthTest:!0,premultipliedAlpha:!1,blending:ce,side:zt,uniforms:{map:{value:t},uGrid:{value:new X(...i)},uAtlasPadding:{value:.0025},uColor:{value:new k(n)},uBrightness:{value:r},uUseTextureColor:{value:a?1:0},uColorVariation:{value:o},uOpacity:{value:s},uMode:{value:c},uShadingInfluence:{value:l},uEdgeSoftness:{value:h},uDebug:{value:0},uShaderDebug:{value:0}},vertexShader:"attribute vec3 aOffset;attribute vec2 aScale;attribute float aRotation;attribute float aFrame;attribute float aLife;attribute float aVariation;uniform vec2 uGrid;uniform float uAtlasPadding;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){float col=mod(aFrame,uGrid.x),row=floor(aFrame/uGrid.x);vec2 p=position.xy*aScale;float c=cos(aRotation),s=sin(aRotation);p=mat2(c,-s,s,c)*p;vec4 center=modelViewMatrix*vec4(aOffset,1.);center.xy+=p;gl_Position=projectionMatrix*center;vec2 cellUv=uv*(1.-2.*uAtlasPadding)+uAtlasPadding;vUv=(cellUv+vec2(col,row))/uGrid;vLocalUv=uv;vLife=aLife;vVariation=aVariation;}",fragmentShader:"uniform sampler2D map;uniform vec3 uColor;uniform float uBrightness;uniform float uColorVariation;uniform float uOpacity;uniform int uMode;uniform float uShadingInfluence;uniform float uEdgeSoftness;uniform int uDebug;uniform int uShaderDebug;varying vec2 vUv;varying vec2 vLocalUv;varying float vLife;varying float vVariation;void main(){vec4 tex=texture2D(map,vUv);if(uDebug==1){gl_FragColor=vec4(1.,.22,.04,.92);return;}if(uShaderDebug==1){gl_FragColor=vec4(tex.rgb,1.);return;}if(uShaderDebug==2){gl_FragColor=vec4(vec3(tex.a),1.);return;}vec3 tint=uColor*(1.+(vVariation-.5)*2.*uColorVariation);float alpha=tex.a*uOpacity*vLife;vec3 rgb=tint;if(uMode==1){rgb=tex.rgb*uBrightness;}else if(uMode==2){rgb=tint*uBrightness;}else if(uMode==3){rgb=mix(vec3(1.),tex.rgb,uShadingInfluence)*tint*uBrightness;}else if(uMode==4){vec2 q=vLocalUv-.5;float radial=length(q*vec2(1.,.88))*2.;float edge=smoothstep(1.,mix(.48,.08,uEdgeSoftness),radial);alpha=edge*(.78+.22*sin(vLocalUv.x*9.+sin(vLocalUv.y*7.)))*uOpacity*vLife;rgb=tint*uBrightness;}if(uShaderDebug==3){gl_FragColor=vec4(rgb,1.);return;}if(uShaderDebug==4){gl_FragColor=vec4(vec3(alpha),1.);return;}if(alpha<=.001)discard;gl_FragColor=vec4(rgb,alpha);}"}),this.mesh=new ut(this.geometry,this.material),this.mesh.frustumCulled=!1,this.mesh.castShadow=!1,this.mesh.receiveShadow=!1}resize(t,e=!1){let i=Math.max(0,Math.floor(Number(t)||0));if(!e&&i<=this.count||i===this.count)return;let n=[this.offset,this.scale,this.rotation,this.frame,this.life,this.variation];this.count=i,this.offset=new Float32Array(i*3),this.scale=new Float32Array(i*2),this.rotation=new Float32Array(i),this.frame=new Float32Array(i),this.life=new Float32Array(i),this.variation=new Float32Array(i),e||(this.offset.set(n[0]),this.scale.set(n[1]),this.rotation.set(n[2]),this.frame.set(n[3]),this.life.set(n[4]),this.variation.set(n[5]));for(let r=e?0:n[5].length;r<i;r++)this.variation[r]=this.randomSeed==null?Math.random():oc(this.randomSeed,r+813);let s=(r,a)=>new Fe(r,a).setUsage(st);this.geometry.setAttribute("aOffset",s(this.offset,3)),this.geometry.setAttribute("aScale",s(this.scale,2)),this.geometry.setAttribute("aRotation",s(this.rotation,1)),this.geometry.setAttribute("aFrame",s(this.frame,1)),this.geometry.setAttribute("aLife",s(this.life,1)),this.geometry.setAttribute("aVariation",new Fe(this.variation,1)),this.geometry.instanceCount=i,this.geometry.boundingSphere=new j(new y,1)}setOpacity(t){this.material.uniforms.uOpacity.value=t}setColorSettings(t,e,i){this.material.uniforms.uColor.value.set(t),this.material.uniforms.uBrightness.value=e,this.material.uniforms.uColorVariation.value=i}setMode(t){this.material.uniforms.uMode.value=t}setShadingInfluence(t){this.material.uniforms.uShadingInfluence.value=t}setEdgeSoftness(t){this.material.uniforms.uEdgeSoftness.value=t}setDiagnostic(t){this.material.uniforms.uDebug.value=t}setShaderDiagnostic(t){this.material.uniforms.uShaderDebug.value=t}updateInstance(t,e,i,n,s,r,a,o,c){let l=t*3,h=t*2;this.offset[l]=e,this.offset[l+1]=i,this.offset[l+2]=n,this.scale[h]=s,this.scale[h+1]=r,this.rotation[t]=a,this.frame[t]=o,this.life[t]=c}commit(t=this.count){let e=Math.max(0,Math.min(this.count,Math.floor(Number(t)||0)));if(this.geometry.instanceCount=e,!!e)for(let[i,n]of[["aOffset",3],["aScale",2],["aRotation",1],["aFrame",1],["aLife",1]]){let s=this.geometry.attributes[i];s.clearUpdateRanges(),s.addUpdateRange(0,e*n),s.needsUpdate=!0}}};var lc=d=>Math.max(0,Math.min(1,d)),Tn=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},di=class{constructor(t,e,i=!1){this.config=t,this.isStorm=i,this.randomSeed=Number(t.randomSeed)+(i?301:151);let n=Math.max(1,i?t.stormCloudCount:t.smokeCount);this.count=n,this.group=new ht,this.cloud=new wn({texture:e,count:n,grid:[4,4],color:i?t.stormCloudColor:t.smokeColor,opacity:i?t.stormCloudOpacity:t.smokeOpacity,brightness:i?t.stormCloudBrightness:t.smokeBrightness,shadingInfluence:i?t.stormCloudDensity:t.smokeElectricalInfluence,edgeSoftness:1,mode:3,randomSeed:this.randomSeed}),this.group.add(this.cloud.mesh),this.cloud.mesh.frustumCulled=!0,this.seeds=new Float32Array(n*5);for(let s=0;s<this.seeds.length;s++)this.seeds[s]=Tn(this.randomSeed,s);this.activeCount=n,this.emissionCutoff=null,this.endingTime=null,this.endingLife=null,this.currentIntensity=1,this.currentEndingFade=1,this.updateBounds()}beginEnding(t){if(!(this.isStorm||this.endingTime!==null)){this.endingTime=Math.max(0,Number(t)||0),this.emissionCutoff=this.activeCount,this.endingLife=new Float32Array(this.count);for(let e=0;e<this.count;e++)this.endingLife[e]=(this.seeds[e*5]+this.endingTime*.08)%1}}update(t,e,i,n={},s=!0){let r=this.config,a=this.isStorm;this.currentIntensity=e,this.currentEndingFade=n.fade??1;let o=a?Math.min(r.stormCloudCount,this.count):Math.min(r.smokeCount,this.count),c=a?o:Math.min(o,Math.max(0,Math.floor(r.smokeEmissionRate*r.smokeLifetime)));n.emissionStopped&&this.endingTime===null&&this.beginEnding(t),!n.emissionStopped&&!a&&(this.emissionCutoff=null);let l=!a&&n.emissionStopped?Math.min(c,this.emissionCutoff??c):c,h=0;for(let u=0;u<o;u++){let f=u*5,p=(this.seeds[f]+t*(a?.025:.08))%1,m=!a&&this.endingLife?this.endingLife[u]+Math.max(0,t-this.endingTime)*.08:p,g=lc(m),x=!a&&this.endingLife&&m>=1,v=u<l&&!x;if(!v)continue;let S=h++;if(!s)continue;let M=a?r.stormCloudRadius:r.smokeSpreadRadius,b=a?r.stormCloudTurbulence:r.smokeTurbulence,T=this.seeds[f+1]*6.28+t*.12,A=Math.sin(t*(a?.7:1.3)+this.seeds[f+2]*6.28)*b*.22,I=Math.cos(T)*M*(.2+this.seeds[f+2]*.8)+A,E=Math.sin(T)*M*(.2+this.seeds[f+2]*.8)+Math.cos(T*1.7+t)*b*.16,R=a?r.stormCloudHeightOffset+(this.seeds[f+3]-.5)*M*.55+A*.35:r.groundOffset+g*r.smokeUpwardSpeed*r.smokeLifetime+(this.seeds[f+3]-.5)*.7,D=a?r.stormCloudParticleSize*(.7+this.seeds[f+4]*.7):r.smokeParticleSize*(.65+this.seeds[f+4]*r.smokeSizeVariation),P=v?a?.75:Math.min(1,g*7,(1-g)*3):0;this.cloud.updateInstance(S,I,R,E,D,D*(.7+this.seeds[f+4]*.45),this.seeds[f+2]*6.28+t*(a?.08:r.smokeRotationSpeed),Math.floor(this.seeds[f]*16),P)}this.activeCount=h,this.cloud.setColorSettings(a?r.stormCloudColor:r.smokeColor,(a?r.stormCloudBrightness:r.smokeBrightness)*(1+e*(a?r.stormCloudElectricalInfluence:r.smokeElectricalInfluence)),0),this.cloud.setShadingInfluence(a?r.stormCloudDensity:r.smokeElectricalInfluence),this.cloud.setOpacity((a?r.stormCloudOpacity:r.smokeOpacity)*e*(a?1:n.fade??1)),s&&this.cloud.commit(h),this.cloud.mesh.visible=(a?r.visibility?.stormCloud:r.visibility?.impactSmoke)!==!1&&(a?e>.002:this.activeCount>0)}applySettings(t,e=!1){this.config=t;let i=Math.max(0,Math.floor(Number(this.isStorm?t.stormCloudCount:t.smokeCount)||0));if(i>this.count||e&&i<this.count){let a=this.seeds;this.seeds=new Float32Array(i*5),e||this.seeds.set(a);for(let o=e?0:a.length;o<this.seeds.length;o++)this.seeds[o]=Tn(this.randomSeed,o);if(this.count=i,this.endingLife){let o=new Float32Array(i);e||o.set(this.endingLife),this.endingLife=o}}let n=Number(t.randomSeed)+(this.isStorm?301:151);if(n!==this.randomSeed){this.randomSeed=n;for(let a=0;a<this.seeds.length;a++)this.seeds[a]=Tn(n,a);this.cloud.randomSeed=n;for(let a=0;a<this.cloud.variation.length;a++)this.cloud.variation[a]=Tn(n,a+813);this.cloud.geometry.attributes.aVariation.needsUpdate=!0}this.cloud.resize(i,e),this.updateBounds();let s=this.isStorm?t.stormCloudBrightness:t.smokeBrightness,r=this.isStorm?t.stormCloudElectricalInfluence:t.smokeElectricalInfluence;this.cloud.setColorSettings(this.isStorm?t.stormCloudColor:t.smokeColor,s*(1+this.currentIntensity*r),0),this.cloud.setShadingInfluence(this.isStorm?t.stormCloudDensity:t.smokeElectricalInfluence),this.cloud.setOpacity((this.isStorm?t.stormCloudOpacity:t.smokeOpacity)*this.currentIntensity*(this.isStorm?1:this.currentEndingFade))}updateBounds(){let t=this.config,e=this.isStorm?Math.max(0,Number(t.stormCloudRadius)||0):Math.max(0,Number(t.smokeSpreadRadius)||0),i=Math.max(0,Number(this.isStorm?t.stormCloudTurbulence:t.smokeTurbulence)||0),n=Math.max(0,Number(this.isStorm?t.stormCloudParticleSize:t.smokeParticleSize)||0)*1.5,s=this.isStorm?Math.abs(Number(t.stormCloudHeightOffset)||0)+e*.3+i+n:Math.abs(Number(t.groundOffset)||0)+Math.max(0,Number(t.smokeUpwardSpeed)||0)*Math.max(0,Number(t.smokeLifetime)||0)+n,r=e+i+n;this.cloud.geometry.boundingSphere=new j(new y,Math.hypot(r,s))}reset(){this.activeCount=this.count,this.emissionCutoff=null,this.endingTime=null,this.endingLife=null,this.currentIntensity=1,this.currentEndingFade=1}dispose(){this.cloud.geometry.dispose(),this.cloud.material.dispose()}};var Os={glow:"assets/textures/source-assets/Thunderbolt/glow.png",impact:"assets/textures/source-assets/Thunderbolt/impact_flash.png",smoke:"assets/textures/source-assets/Thunderbolt/smoke_atlas.png"},hc=1,Rt=d=>Math.max(0,Math.min(1,d)),fi=d=>{let t=0;if(!d)return t;for(let e of Object.values(d.attributes||{}))t+=e.array?.byteLength||0;return t+(d.index?.array?.byteLength||0)},uc=(d,t)=>{let e=Math.sin(d*12.9898+t*78.233)*43758.5453;return e-Math.floor(e)},Us=class extends mn{constructor(t={}){let{position:e,textureUrls:i,textures:n,instanceId:s,spawnInfo:r,playbackRate:a,spawnSpeed:o,scene:c,lightManager:l,...h}=t,u=Nr(h);h.qualityPreset&&Fs[h.qualityPreset]&&Object.assign(u,Fs[h.qualityPreset]);let f=Number.isFinite(r?.duration)?Math.max(0,Number(r.duration)):null;f!==null&&(u.sustainedDuration=f,u.infiniteSustain=!1,u.loop=!1),u.lightningRenderMode="procedural",super({object3D:new ht,loop:!1,playbackRate:a,spawnSpeed:o}),this.config=u,this.lightManager=l||c?.userData?.particleLightManager||(c?cc.forScene(c):null),this.localVisibilitySphere=new j(new y(0,u.lightningHeight*.5,0),u.lightningHeight),this.visibilitySphere=new j(new y,u.lightningHeight),this.offscreenOptimizationEnabled=!0,this.isOffscreen=!1,this.wasOffscreen=!1,this.visualUpdatesEnabled=!0,this.skippedGeometryUpdates={procedural:0,ground:0,particles:0},this.smokeEndingOptions={emissionStopped:!1,fade:1},this.stormEndingOptions={},this.lastVisibilityEvaluationMs=0,this.visibilityBounds=null,this.presetCapacityFinalized=!1,this.playbackRate=Number(u.animationSpeed)||this.playbackRate,this.visibility={...u.visibility},this.instanceId=s||`thunderbolt-${hc++}`,this.spawnInfo=r||null,this.hasExplicitSpawnDuration=f!==null,this.requestedSustainedDuration=f===null?Math.max(0,Number(u.sustainedDuration)||0):f,this.effectiveSustainedDuration=this.requestedSustainedDuration,this.restrikeEvents=[],this.restrikeEventIndex=0,this.buildRestrikeSchedule(),this.object3D.name="ThunderBolt",this.object3D.scale.setScalar(Number(u.overallScale)||1),e&&this.object3D.position.copy(e),this.phaseTime=0,this.impactTriggered=!1,this.elapsedSimulationTime=0,this.dust={activeCount:0,setDustSettings(){},setParticleCount(){},setRenderingMode(){},setShaderDiagnostic(){},setTestParticle(){}};let p=i||Os;this.textureUrls=p,this.acquiredTextureUrls=[],this.suppliedTextures=n||null,this.textures=n?{...n}:{},this.textures.glow||(this.textures.glow=this.acquireTexture(p.glow,{name:"glow.png",component:"ThunderBolt impact"})),this.textures.impact||(this.textures.impact=this.acquireTexture(p.impact,{name:"impact_flash.png",component:"ThunderBolt impact"})),this.textures.smoke||(this.textures.smoke=this.acquireTexture(p.smoke,{name:"smoke_atlas.png",component:"ThunderBolt smoke"})),this.ready=Promise.all(yn().map(m=>m.promise||Promise.resolve())),this.proceduralBeam=new Mn(u),this.groundArcs=new _n(u),this.sparks=new bn(u),this.impact=new En(u,this.textures,this.lightManager),this.smoke=new di(u,this.textures.smoke,!1),this.stormCloud=new di(u,this.textures.smoke,!0),this.object3D.add(this.proceduralBeam.mesh,this.groundArcs.group,this.sparks.points,this.impact.group,this.smoke.group,this.stormCloud.group),this.componentRoots={mainLightning:this.proceduralBeam.mesh,branches:this.proceduralBeam.mesh,subBranches:this.proceduralBeam.mesh,groundElectricity:this.groundArcs.group,impactFlash:this.impact.initialFlashGroup,shockwave:this.impact.shockwave,plasmaGlow:this.impact.plasma,sparks:this.sparks.points,impactSmoke:this.smoke.group,stormCloud:this.stormCloud.group,environmentalLighting:this.impact.lightingGroup},this.components=[this.proceduralBeam,this.groundArcs,this.sparks,this.impact,this.smoke,this.stormCloud],this.sustainedElapsed=0,this.endingElapsed=0,this.endingStarted=!1,this.smokeEmissionStopped=!1,this.smokeFadeStart=null,this.resetEffect()}update(t,e=null){let i=globalThis.__particlePreviewPerformanceEnabled===!0,n=i?performance.now():0;this.frameContext=e;let s=!!e?.frustum,r=this.offscreenOptimizationEnabled&&e?.enabled!==!1&&s;return this.visualUpdatesEnabled=!r,s?(this.updateVisibilityBounds(e.margin),this.object3D.updateWorldMatrix(!0,!1),this.visibilitySphere.copy(this.localVisibilitySphere).applyMatrix4(this.object3D.matrixWorld),this.isOffscreen=!e.frustum.intersectsSphere(this.visibilitySphere),this.visualUpdatesEnabled=!r||!this.isOffscreen,this.lastVisibilityEvaluationMs=i?performance.now()-n:0,e.evaluationMs+=this.lastVisibilityEvaluationMs):this.isOffscreen=!1,this.wasOffscreen=this._lastOffscreen===!0,this._lastOffscreen=this.isOffscreen,this.wasOffscreen&&this.isOffscreen,e?.showBounds?(this.visibilityBounds||(this.visibilityBounds=new ut(new ii(1,12,8),new Be({color:6612655,wireframe:!0,depthTest:!1,transparent:!0,opacity:.5})),this.visibilityBounds.name="ThunderBolt visibility bounds",this.object3D.add(this.visibilityBounds)),this.visibilityBounds.visible=!0,this.visibilityBounds.position.copy(this.localVisibilitySphere.center),this.visibilityBounds.scale.setScalar(this.localVisibilitySphere.radius)):this.visibilityBounds&&(this.visibilityBounds.visible=!1),this.groundArcs?.setVisualCulled?.(!this.visualUpdatesEnabled),this.playing?(super.update(t),r||(this.lastVisibilityEvaluationMs=0),this):(this.wasOffscreen&&!this.isOffscreen&&this.updateEffect(0,this.elapsed),r||(this.lastVisibilityEvaluationMs=0),this)}updateVisibilityBounds(t=0){let e=this.config,i=Math.max(.1,Number(e.lightningHeight)||0,Number(e.boltHeight)||0,Number(e.proceduralBeamHeight)||0),n=Math.max(0,Number(e.proceduralLargeDisplacementStrength)||0)+Math.max(0,Number(e.proceduralMediumDisplacementStrength)||0)+Math.max(0,Number(e.proceduralFineDisplacement)||0),s=Math.max(0,Number(e.lateralDisplacement)||0)*Math.max(0,Number(e.turbulenceStrength)||0),r=Math.max(Number(e.boltWidth)||0,Number(e.proceduralGlowWidth)||0,Number(e.outerGlowWidth)||0,Number(e.proceduralOuterGlowWidth)||0)+n+s,a=Math.max(Number(e.branchMaxLength)||0,i*Math.max(1,Number(e.proceduralBranchLengthMultiplier)||Number(e.proceduralBranchLength)||1)),o=Math.max(Number(e.groundSpreadRadius)||0,Number(e.groundArcMaximumLength)||0,Number(e.groundElectricityRadius)||0)+Math.max(0,Number(e.groundArcLargeDisplacement)||0),c=Math.max(Number(e.smokeSpreadRadius)||0,Number(e.stormCloudRadius)||0)+Math.max(Number(e.smokeTurbulence)||0,Number(e.stormCloudTurbulence)||0)+Math.max(0,Number(e.smokeParticleSize)||0,Number(e.stormCloudParticleSize)||0),l=Math.max((Number(e.smokeUpwardSpeed)||0)*(Number(e.smokeLifetime)||0),Math.abs(Number(e.stormCloudHeightOffset)||0)+(Number(e.stormCloudRadius)||0)),h=Math.max(0,Number(e.sparkMaxVelocity)||0)*Math.max(0,Number(e.sparkLifetime)||0)+(Number(e.sparkSize)||0),u=Math.max(Number(e.impactRadius)||0,(Number(e.shockwaveMaxRadius)||0)*(Number(e.shockwaveRadiusMultiplier)||1),Number(e.impactFlashSustainedRadius)||0),f=Math.max(o,c,h,u,a*.85)+r,p=i*.5+Math.max(a,l,h,Number(e.upperLightHeightOffset)||0);this.localVisibilitySphere.center.set(0,i*.5,0),this.localVisibilitySphere.radius=Math.hypot(f,p)+Math.max(0,t)}acquireTexture(t,e){return this.acquiredTextureUrls.push(t),gn(t,e)}buildRestrikeSchedule(t=0){if(this.restrikeEvents.length=0,this.restrikeEventIndex=0,this.config.proceduralRestrikeEnabled===!1)return;let e=Math.max(0,Number(this.effectiveSustainedDuration)||0),i=Math.max(.01,Number(this.config.proceduralRestrikeFrequency)||3),n=Rt(Number(this.config.proceduralRestrikeTimingVariation)||0),s=Math.max(.005,Number(this.config.proceduralRestrikeDuration)||.065),r=1/i,a=0,o=0;for(;a<e&&o<4096;){let c=(uc(Number(this.config.randomSeed)||0,o+739)*2-1)*n;if(a+=Math.max(.01,r*(1+c)),a>=e)break;this.restrikeEvents.push(a),o++}for(;this.restrikeEventIndex<this.restrikeEvents.length&&this.restrikeEvents[this.restrikeEventIndex]+s<=t;)this.restrikeEventIndex++}restrikeIntensity(t){if(this.config.proceduralRestrikeEnabled===!1)return 0;let e=Math.max(.005,Number(this.config.proceduralRestrikeDuration)||.065);for(;this.restrikeEventIndex<this.restrikeEvents.length&&this.restrikeEvents[this.restrikeEventIndex]+e<=t;)this.restrikeEventIndex++;if(this.restrikeEventIndex>=this.restrikeEvents.length)return 0;let i=(t-this.restrikeEvents[this.restrikeEventIndex])/e;if(i<0||i>1)return 0;let n=Math.sin(Math.PI*i);return n*n}updateLifecycle(t){let e=this.config,i=Math.max(0,t),n=this.elapsed-i,s=Math.max(0,t),r=0;for(;r++<8&&this.state!==N.FINISHED;){let a=1/0;if(this.state===N.GATHERING)a=Math.max(0,Number(e.descendingDuration)||0);else if(this.state===N.FORMING)a=Math.max(.001,Number(e.initialImpactDuration)||.2);else if(this.state===N.SUSTAINED)a=this.effectiveSustainedDuration;else if(this.state===N.DESTABILIZING)a=.08;else if(this.state===N.DISSIPATING)a=this.getEndingDuration();else break;let o=Math.max(0,a-this.phaseTime);if(s<o){this.phaseTime+=s,s=0;break}if(s=Math.max(0,s-o),this.phaseTime=a,this.state===N.SUSTAINED&&(this.sustainedElapsed=this.effectiveSustainedDuration),this.state===N.GATHERING)this.state=N.FORMING,this.phaseTime=0,this.triggerImpactBurst(n+i-s);else if(this.state===N.FORMING)if(this.effectiveSustainedDuration>0)this.state=N.SUSTAINED,this.phaseTime=0;else{let c=i-s,l=n+c;this.freezeProceduralBeamAt(c,l),this.beginDissipation(l)}else if(this.state===N.SUSTAINED||this.state===N.DESTABILIZING){let c=i-s,l=n+c;this.freezeProceduralBeamAt(c,l),this.beginDissipation(l)}else if(this.state===N.DISSIPATING){this.endingElapsed=a,this.state=N.FINISHED,this.playing=!1,this.object3D.visible=!1,this.loop&&this.restart();break}if(s<=0)break}this.state===N.SUSTAINED&&(this.sustainedElapsed=Math.min(this.effectiveSustainedDuration,this.phaseTime)),this.state===N.DISSIPATING&&(this.endingElapsed=this.phaseTime)}getEndingDuration(){return Math.max(.01,Number(this.config.boltFadeDuration)||.25,Number(this.config.branchFadeDuration)||.15,Number(this.config.glowFadeDuration)||.35,Number(this.config.smokeFadeDuration)||1.5,Number(this.config.groundArcEndingFadeDuration)||.2,Number(this.config.impactFlashEndingFadeDuration)||.24,Number(this.config.shockwaveLifetime)||.35,Number(this.config.dissipationDuration)||.35)}freezeProceduralBeamAt(t,e){this.proceduralBeam.config=this.config;let i=this.proceduralBeam.lastIntensity||1;this.state===N.SUSTAINED?i=.9+.12*Math.sin(e*this.config.flickerSpeed)+.05*Math.sin(e*3.7):this.state===N.FORMING?i=1.35-Rt(this.phaseTime/Math.max(.001,this.config.initialImpactDuration))*.2:this.state===N.DESTABILIZING&&(i=1-Rt(this.phaseTime/.08)*.25);let n=this.state===N.SUSTAINED?this.restrikeIntensity(this.phaseTime):0;this.proceduralBeam.update(Math.max(0,t),e,i,1,n),this.proceduralBeam.freeze()}beginDissipation(t=this.elapsed){this.state!==N.DISSIPATING&&(this.state=N.DISSIPATING,this.phaseTime=0,this.endingElapsed=0,this.endingStarted=!0,this.smokeEmissionStopped=!0,this.smokeFadeStart=t,this.smoke.beginEnding?.(t),this.sparks.beginEnding?.(t),this.proceduralBeam.freeze())}triggerImpactBurst(t){this.impactTriggered||(this.impactTriggered=!0,this.groundArcs.triggerInitialBurst(t),this.impact.triggerInitialBurst(t))}replayInitialImpact(){if(this.state===N.IDLE||this.state===N.FINISHED||this.state===N.DISSIPATING)return this.restart();this.groundArcs.triggerInitialBurst(this.elapsed,!0),this.impact.triggerInitialBurst(this.elapsed);let t=this.proceduralBeam.lastIntensity||1,e=this.state===N.SUSTAINED?this.proceduralBeam.restrikeAmount:0;return this.groundArcs.update(this.elapsed,t,this.visibility.groundElectricity,this.state,this.phaseTime,e),this.impact.update(this.elapsed,t,this.state,this.phaseTime,e),this}updateEffect(t,e){let i=this.config,n=this.visualUpdatesEnabled;this.skippedGeometryUpdates.procedural=0,this.skippedGeometryUpdates.ground=0,this.skippedGeometryUpdates.particles=0,this.lastSkippedUploadBytes=0;let s=0,r=1;this.state===N.GATHERING?(r=Rt(this.phaseTime/Math.max(.001,i.descendingDuration)),s=.35+r*.65):this.state===N.FORMING?s=1.35-Rt(this.phaseTime/Math.max(.001,i.initialImpactDuration))*.2:this.state===N.SUSTAINED?s=.9+.12*Math.sin(e*i.flickerSpeed)+.05*Math.sin(e*3.7):this.state===N.DISSIPATING?s=1:this.state===N.DESTABILIZING&&(s=1-Rt(this.phaseTime/.08)*.25);let a=this.state===N.SUSTAINED?this.restrikeIntensity(this.phaseTime):0;if(this.state===N.DISSIPATING){let h=1-Rt(this.phaseTime/Math.max(.01,i.branchFadeDuration)),u=1-Rt(this.phaseTime/Math.max(.01,i.glowFadeDuration)),f=1-Rt(this.phaseTime/Math.max(.01,i.boltFadeDuration));this.proceduralBeam.setEndingFades({bolt:f,glow:u,branches:h}),this.proceduralBeam.update(0,e,s,r,a,n)}else this.proceduralBeam.update(t,e,s,r,a,n);this.groundArcs.config=i;let o=this.state===N.DISSIPATING?1-Rt(this.phaseTime/Math.max(.01,Number(i.groundArcEndingFadeDuration)||.2)):0;this.groundArcs.update(e,s,this.visibility.groundElectricity,this.state,this.phaseTime,a,o,!n),this.sparks.config=i,this.sparks.update(e,s,this.state,n),this.impact.update(e,s,this.state,this.phaseTime,a,o);let c=this.state===N.DISSIPATING?Math.max(0,1-Rt(this.phaseTime/Math.max(.01,i.smokeFadeDuration))):1,l=this.state===N.DISSIPATING?1:s;this.smokeEndingOptions.emissionStopped=this.smokeEmissionStopped,this.smokeEndingOptions.fade=c,this.smoke.update(e,l,this.state,this.smokeEndingOptions,n),this.stormCloud.update(e,s,this.state,this.stormEndingOptions,n),n||(this.skippedGeometryUpdates.procedural++,this.skippedGeometryUpdates.ground++,this.skippedGeometryUpdates.particles++,globalThis.__particlePreviewPerformanceEnabled===!0&&(this.lastSkippedUploadBytes+=fi(this.proceduralBeam.geometry)+fi(this.groundArcs.geometry)+fi(this.sparks.geometry)+fi(this.smoke.cloud.geometry)+fi(this.stormCloud.cloud.geometry))),this.elapsedSimulationTime=this.elapsed}play(){return super.play(),this.object3D.visible=!0,this}restart(){return this.resetEffect(),this.play()}stop(){return this.playing=!0,this.state=N.DESTABILIZING,this.phaseTime=0,this.object3D.visible=!0,this}stopImmediate(){return this.stop(),this.impact.reset(),this.state=N.FINISHED,this.playing=!1,this.object3D.visible=!1,this}setComponentVisible(t,e){if(!(t in this.componentRoots))return this;let i=!!e;if(this.visibility[t]=i,this.config.visibility[t]=i,t==="mainLightning")this.proceduralBeam.mesh.visible=i&&this.object3D.visible;else if(t==="branches"){let n=this.proceduralBeam.material.uniforms;n.uPrimaryVisible.value=i&&this.config.proceduralPrimaryVisible!==!1?1:0,n.uSecondaryVisible.value=i&&this.visibility.subBranches!==!1&&this.config.proceduralSecondaryVisible!==!1?1:0}else t==="subBranches"?this.proceduralBeam.material.uniforms.uSecondaryVisible.value=i&&this.visibility.branches!==!1&&this.config.proceduralSecondaryVisible!==!1?1:0:this.componentRoots[t].visible=i;return this}setGroundRadiusDiagnostic(t){return this.groundArcs?.setRadiusDiagnostic(t),this}setGroundDiagnostic(t,e=!0){return this.groundArcs?.setDiagnostic(t,e),this}setDiagnosticMode(t){this.diagnosticMode=t}applySettings(t={}){let e=!!(t.qualityPreset&&!this.presetCapacityFinalized&&this.state===N.IDLE&&!this.playing&&!this.proceduralBeam?.initialized),i=[this.config.proceduralRestrikeEnabled,this.config.proceduralRestrikeFrequency,this.config.proceduralRestrikeTimingVariation,this.config.randomSeed].join("|");t.qualityPreset&&Object.assign(this.config,Fs[t.qualityPreset]||{},{qualityPreset:t.qualityPreset});let{visibility:n,...s}=t;return Object.prototype.hasOwnProperty.call(t,"groundArcDiagnostic")&&(this.groundArcs.diagnosticOverride=null),this.hasExplicitSpawnDuration&&delete s.sustainedDuration,Object.prototype.hasOwnProperty.call(t,"proceduralBeamDisplacement")&&!Object.prototype.hasOwnProperty.call(t,"proceduralLargeDisplacementStrength")&&(s.proceduralLargeDisplacementStrength=t.proceduralBeamDisplacement),Object.prototype.hasOwnProperty.call(t,"proceduralDisplacementFrequency")&&!Object.prototype.hasOwnProperty.call(t,"proceduralLargeDisplacementFrequency")&&(s.proceduralLargeDisplacementFrequency=t.proceduralDisplacementFrequency),Object.assign(this.config,s),this.hasExplicitSpawnDuration&&(this.config.loop=!1),!this.hasExplicitSpawnDuration&&Object.prototype.hasOwnProperty.call(t,"sustainedDuration")&&(this.requestedSustainedDuration=Math.max(0,Number(this.config.sustainedDuration)||0),this.effectiveSustainedDuration=this.requestedSustainedDuration),([this.config.proceduralRestrikeEnabled,this.config.proceduralRestrikeFrequency,this.config.proceduralRestrikeTimingVariation,this.config.randomSeed].join("|")!==i||Object.prototype.hasOwnProperty.call(t,"sustainedDuration"))&&this.buildRestrikeSchedule(this.state===N.SUSTAINED?this.phaseTime:0),n&&Object.assign(this.config.visibility,n),this.visibility={...this.config.visibility},Object.prototype.hasOwnProperty.call(t,"animationSpeed")&&(this.playbackRate=Number(this.config.animationSpeed)||1),this.loop=!!this.config.loop,this.proceduralBeam.applySettings(this.config,e),this.groundArcs.applySettings(this.config),this.sparks.applySettings(this.config,e),this.impact.applySettings(this.config),this.smoke.applySettings(this.config,e),this.stormCloud.applySettings(this.config),e&&(this.presetCapacityFinalized=!0),this.config.lightningRenderMode="procedural",this.proceduralBeam.mesh.visible=this.visibility.mainLightning!==!1&&this.object3D.visible,this}setPosition(t,e,i){return this.object3D.position.set(t,e,i),this}setSpeed(t){if(!Number.isFinite(t)||t<=0)throw new RangeError("Speed must be greater than 0.");return this.spawnSpeed=t,this}resume(){return this.state===N.FINISHED?this.restart():this.play(),this}isFinished(){return this.state===N.FINISHED}getDiagnostics(){let t=this.effectiveSustainedDuration,e=this.state===N.SUSTAINED?this.phaseTime:this.sustainedElapsed,i=this.proceduralBeam.frozen,n=this.state===N.DISSIPATING?this.phaseTime:this.endingElapsed||0,s=this.groundArcs.getDiagnostics(),r=this.object3D.visible&&this.proceduralBeam.mesh.visible,a=this.object3D.visible?s.triangles:0,o=this.object3D.visible?s.drawCalls:0,c=r?this.proceduralBeam.mainBoltTriangles:0,l=r?this.proceduralBeam.primaryBranchTriangles:0,h=r?this.proceduralBeam.secondaryBranchTriangles:0,u=r?this.proceduralBeam.geometry.drawRange.count/3:0,f=this.object3D.visible?(this.impact.initialFlashGroup.visible?4:0)+(this.impact.plasma.visible?2:0)+(this.impact.shockwave.visible?Math.min(this.impact.shockwave.geometry.drawRange.count,this.impact.shockwave.geometry.index?.count??this.impact.shockwave.geometry.attributes.position.count)/3:0):0,p=this.object3D.visible&&this.smoke.cloud.mesh.visible?(this.smoke.cloud.geometry.drawRange.count===1/0?this.smoke.cloud.geometry.index.count:this.smoke.cloud.geometry.drawRange.count)/3*this.smoke.cloud.geometry.instanceCount:0,m=this.object3D.visible&&this.stormCloud.cloud.mesh.visible?(this.stormCloud.cloud.geometry.drawRange.count===1/0?this.stormCloud.cloud.geometry.index.count:this.stormCloud.cloud.geometry.drawRange.count)/3*this.stormCloud.cloud.geometry.instanceCount:0,g=this.object3D.visible?(this.impact.initialFlashGroup.visible?2:0)+(this.impact.plasma.visible?1:0)+(this.impact.shockwave.visible?1:0):0,x=u+a+f+p+m,v=0,S=this.object3D.visible?Number(this.smoke.cloud.mesh.visible)+Number(this.stormCloud.cloud.mesh.visible):0,M=Number(r)+o+g+S+v;return{instanceId:this.instanceId,state:this.state,phaseElapsed:this.phaseTime,elapsedSimulationTime:this.elapsed,elapsedRealTime:this.elapsedRealTime,activeLightningSegments:this.proceduralBeam.count,activeBranches:this.proceduralBeam.visiblePrimary,activeSubBranches:this.proceduralBeam.visibleSecondary,activeGroundArcs:this.groundArcs.activeArcs,activeGroundBranches:this.groundArcs.activeBranches,groundArcDrawCalls:o,groundArcTriangles:a,groundArcVertices:this.object3D.visible?s.vertices:0,groundArcAllocatedVertexCapacity:s.allocatedVertexCapacity,groundArcTextureCount:s.textureCount,groundSubmittedIndexCount:this.object3D.visible?s.submittedIndexCount:0,groundAllocatedIndexCapacity:s.allocatedIndexCapacity,groundUnusedIndexCapacity:s.allocatedIndexCapacity-(this.object3D.visible?s.submittedIndexCount:0),impactDrawCalls:g,activeSparks:this.sparks.activeCount,activeSmokeParticles:this.smoke.activeCount,smokeAnimationActive:!!(this.playing&&this.smoke.activeCount>0),beamAnimationFrozen:i,branchAnimationFrozen:this.proceduralBeam.frozen,electricalAnimationFrozen:i,electricalAnimationClock:this.proceduralBeam.animationClock,pathEvolutionClock:this.proceduralBeam.pathClock,restrikesEnabled:!!this.config.proceduralRestrikeEnabled,restrikeIntensity:this.proceduralBeam.restrikeAmount,activePrimaryBranches:this.proceduralBeam.visiblePrimary,activeSecondaryBranches:this.proceduralBeam.visibleSecondary,orphanedSecondaryBranches:this.proceduralBeam.orphanedSecondaryBranches,maximumBranchAttachmentError:this.proceduralBeam.maxBranchAttachmentError,branchRegenerationEnabled:!!(procedural&&this.config.proceduralBranchEnabled!==!1&&this.state!==N.DISSIPATING&&!this.proceduralBeam.frozen),endingElapsed:n,lightningRenderMode:this.config.lightningRenderMode,beamDiagnostic:this.config.proceduralDiagnostic,beamDrawCalls:r?1:0,beamSegments:this.proceduralBeam.count,primaryBeamBranches:this.proceduralBeam.activePrimary,secondaryBeamBranches:this.proceduralBeam.activeSecondary,mainBoltTriangles:c,primaryBranchTriangles:l,secondaryBranchTriangles:h,impactTriangles:f,smokeTriangles:p,otherTriangles:m,totalEffectTriangles:x,totalEffectDrawCalls:M,beamAllocatedIndexCapacity:this.proceduralBeam.geometry.index.count,beamSubmittedIndexCount:r?this.proceduralBeam.geometry.drawRange.count:0,beamUnusedIndexCapacity:this.proceduralBeam.geometry.index.count-(r?this.proceduralBeam.geometry.drawRange.count:0),requestedDuration:this.requestedSustainedDuration,effectiveSustainedDuration:t,sustainedElapsed:e,sustainedRemaining:Math.max(0,t-e),totalSimulationElapsed:this.elapsed,totalRealElapsed:this.elapsedRealTime,animationSpeed:this.playbackRate*this.spawnSpeed,activeLights:[this.impact.impactLight,this.impact.upperLight].filter(b=>b.visible&&b.intensity>0).length,brightness:{core:this.config.proceduralCoreBrightness,glow:this.config.proceduralGlowBrightness,branches:this.config.proceduralBranchBrightness},position:this.object3D.position.toArray(),radiusMultiplier:this.spawnInfo?.radius??1,scaleMultiplier:this.spawnInfo?.scale??1,animationSpeedMultiplier:this.spawnInfo?.speed??this.spawnSpeed}}getRuntimeDiagnostics(){return this.getDiagnostics()}setAdaptiveQuality(t={}){if(!this.adaptiveQualityBase){let e=["sparkCount","sparkEmissionRate","smokeCount","smokeEmissionRate","stormCloudCount","proceduralPrimaryBranchCount","proceduralSecondaryBranchCount","groundArcCount","groundArcBranchCount"];this.adaptiveQualityBase=Object.fromEntries(e.map(i=>[i,this.config[i]]));this.adaptiveVisibility={...this.config.visibility};this.adaptiveShockwaveEnabled=this.config.shockwaveEnabled!==!1}let e=(i,n)=>{let s=Number(this.adaptiveQualityBase[i])||0;this.config[i]=Math.max(s>0&&n>0?1:0,Math.floor(s*n))};e("sparkCount",t.particleMultiplier??1);e("sparkEmissionRate",t.particleMultiplier??1);e("smokeCount",t.smokeMultiplier??1);e("smokeEmissionRate",t.smokeMultiplier??1);e("stormCloudCount",t.smokeMultiplier??1);e("proceduralPrimaryBranchCount",t.branchMultiplier??1);e("proceduralSecondaryBranchCount",t.branchMultiplier??1);e("groundArcCount",t.groundArcMultiplier??1);e("groundArcBranchCount",t.groundArcMultiplier??1);let i=t.secondaryEffects==="MINIMAL",n=t.secondaryEffects!=="FULL";this.setComponentVisible("shockwave",this.adaptiveVisibility.shockwave&&!i);this.setComponentVisible("plasmaGlow",this.adaptiveVisibility.plasmaGlow&&!i);this.setComponentVisible("stormCloud",this.adaptiveVisibility.stormCloud&&!n);this.config.shockwaveEnabled=this.adaptiveShockwaveEnabled&&!i;return this}resetEffect(){this.phaseTime=0,this.restrikeEventIndex=0,this.sustainedElapsed=0,this.endingElapsed=0,this.endingStarted=!1,this.impactTriggered=!1,this.smokeEmissionStopped=!1,this.elapsed=0,this.elapsedRealTime=0,this.state=N.IDLE,this.playing=!1,this.object3D.visible=!1,this.proceduralBeam.reset(),this.proceduralBeam.mesh.visible=!1,this.groundArcs.reset(),this.sparks.points.visible=!1,this.sparks.reset?.(),this.impact.reset(),this.impact.update(0,0,"IDLE",0),this.smoke.reset?.(),this.smoke.cloud.mesh.visible=!1,this.stormCloud.cloud.mesh.visible=!1}dispose(){if(!this.disposed){this.disposed=!0,this.playing=!1,this.components.forEach(t=>t.dispose?.()),super.dispose();for(let t of this.acquiredTextureUrls)xn(t);this.acquiredTextureUrls.length=0}}};function Br(d,t,e,i,n=1,s=1,r=1,a={}){if(![d,t,e,i,n,s,r].every(Number.isFinite)||i<0||n<=0||s<=0||r<=0)throw new RangeError("spawnThunderBolt parameters are invalid");let o=Nr(a.tuning||{}),c={...o,sustainedDuration:i,loop:!1,impactRadius:o.impactRadius*n,groundSpreadRadius:o.groundSpreadRadius*n,groundArcMinimumLength:o.groundArcMinimumLength*n,groundArcMaximumLength:o.groundArcMaximumLength*n,groundArcRadiusMultiplier:n,shockwaveRadiusMultiplier:n},l=new Us({...c,position:new y(d,t,e),spawnSpeed:r,scene:a.scene,lightManager:a.lightManager,textureUrls:a.textureUrls,textures:a.textures,instanceId:a.instanceId,spawnInfo:{x:d,y:t,z:e,duration:i,radius:n,scale:s,speed:r}});return l.object3D.scale.multiplyScalar(s),l}var fc=new Set(["low","medium","high"]),Ur=["glow","impact","smoke"],ue=d=>JSON.parse(JSON.stringify(d)),Or=d=>{let t=String(d||"medium").toLowerCase();if(!fc.has(t))throw new RangeError(`Unknown ThunderBolt quality preset: ${d}`);return t},An=class{#t;#e;constructor(t,e){this.#t=t,this.#e=e}get id(){return this.#e.instanceId}get state(){return this.#e.state}get lifecycleState(){return this.#e.state}stop(){return this.#t._has(this)&&this.#e.stop(),this}stopGracefully(){return this.stop()}stopImmediate(){return this.#t._remove(this),this}pause(){return this.#t._has(this)&&this.#e.pause(),this}resume(){return this.#t._has(this)&&this.#e.resume(),this}isFinished(){return this.#e.isFinished()||!this.#t._has(this)}setPosition(t,e,i){return this.#t._has(this)&&this.#e.setPosition(t,e,i),this}setSpeed(t){return this.#t._has(this)&&this.#e.setSpeed(t),this}dispose(){return this.stopImmediate()}},Rn=class d{#t=new Map;static automaticScenes=new WeakMap;constructor({scene:t,camera:e=null,quality:i,config:n={},lightManager:s=null,assetBaseUrl:r=null}={}){if(!t?.add)throw new TypeError("ThunderBoltSystem requires a host Three.js scene.");this.scene=t,this.camera=e,this.config={...ue(Fr),offscreenOptimization:!0,offscreenMargin:2,...ue(n),visibility:{...ue(Fr.visibility),...n.visibility||{}},sharedLighting:{budget:4,evaluationInterval:100,transitionDuration:150,initialFadeInDuration:30,minimumAssignmentTime:300,prioritizeVisible:!0,...n.sharedLighting||{}}},this.quality=Or(i||n.qualityPreset||this.config.qualityPreset||"medium"),this.config.qualityPreset=this.quality,this.configOverrides=ue(n),this.applyQualityOnSpawn=i!==void 0||Object.prototype.hasOwnProperty.call(n,"qualityPreset"),this.textures=null,this.textureUrls=null,this.preloadPromise=null,this.initialized=!1,this.disposed=!1,this.frameMatrix=new Cn.Matrix4,this.frustum=new Cn.Frustum,this.frameContext={frustum:this.frustum,margin:this.config.offscreenMargin,enabled:this.config.offscreenOptimization!==!1,evaluationMs:0,showBounds:!1},this._textureReferencesHeld=!1,this._retainedMaterials=[],this.adaptiveQuality={smokeMultiplier:1,particleMultiplier:1,branchMultiplier:1,groundArcMultiplier:1,maxDynamicLights:4,secondaryEffects:"FULL"},this._automaticRecord=null;let a=s||t.userData?.particleLightManager||null;if(a)this.lightManager=a,this.managesLightManagerUpdates=!1;else{this.lightManager=dc.forScene(t,this.config.sharedLighting);let l=d.automaticScenes.get(t),h=!1;(!l||l.manager.disposed)&&(l={manager:this.lightManager,systems:new Set,updateOwner:null},d.automaticScenes.set(t,l),h=!0),l.systems.add(this),l.updateOwner||(l.updateOwner=this),this._automaticRecord=l,this.managesLightManagerUpdates=l.updateOwner===this,h&&this.lightManager.setSettings(this.config.sharedLighting)}let o=new URL("./textures/",import.meta.url),c=r?new URL(r,import.meta.url):o;c.pathname.endsWith("/")||(c.pathname+="/"),this.textureUrls=Object.fromEntries(Ur.map(l=>[l,new URL(Os[l].split("/").pop(),c).href]))}preload(){return this.disposed?Promise.reject(new Error("ThunderBoltSystem has been disposed.")):this.initialized?Promise.resolve(this):this.preloadPromise?this.preloadPromise:(this.preloadPromise=Promise.resolve().then(()=>{if(this.disposed)throw new Error("ThunderBoltSystem has been disposed.");this.textures={},this._textureReferencesHeld=!0;for(let e of Ur)this.textures[e]=gn(this.textureUrls[e],{name:`${e}.png`,component:"ThunderBolt standalone runtime"});let t=yn();return Promise.all(Object.values(this.textureUrls).map(e=>t.find(i=>i.url===e)?.promise||Promise.reject(new Error(`No texture load record for ${e}`))))}).then(()=>{if(this.disposed)throw new Error("ThunderBoltSystem was disposed during preload.");return this.initialized=!0,this}).catch(t=>{throw this._releaseTextures(),this.preloadPromise=null,new Error(`ThunderBolt texture preload failed: ${t?.message||t}`)}),this.preloadPromise)}init(){return this.preload()}isReady(){return this.initialized&&!this.disposed}spawnThunderBolt(t,e,i,n,s=1,r=1,a=1){if(this.disposed)throw new Error("ThunderBoltSystem has been disposed.");if(!this.isReady())throw new Error("Call and await preload() before spawning a ThunderBolt.");let o={...this.config};delete o.qualityPreset;let c=Br(t,e,i,n,s,r,a,{tuning:o,scene:this.scene,lightManager:this.lightManager,textures:this.textures,textureUrls:this.textureUrls});this.applyQualityOnSpawn&&c.applySettings({...this.configOverrides,qualityPreset:this.quality}),c.config.qualityPreset=this.quality,c.setAdaptiveQuality(this.adaptiveQuality),c.offscreenOptimizationEnabled=this.config.offscreenOptimization!==!1;let l=new An(this,c);return this.#t.set(l,c),this.scene.add(c.object3D),c.play(),l}update(t,e=this.camera){if(this.disposed)return this;this.camera=e;let i=null;e&&(e.updateWorldMatrix(!0,!1),this.frameMatrix.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.frameMatrix),this.frameContext.margin=Math.max(0,Number(this.config.offscreenMargin)||0),this.frameContext.enabled=this.config.offscreenOptimization!==!1,this.frameContext.evaluationMs=0,i=this.frameContext);for(let[n,s]of this.#t)s.update(t,i),s.isFinished()&&this._remove(n);return this._automaticRecord?.updateOwner===this&&this.lightManager.update(t,e),this}setQuality(t){this.quality=Or(t),this.config.qualityPreset=this.quality,this.applyQualityOnSpawn=!0;for(let e of this.#t.values())e.applySettings({...this.configOverrides,qualityPreset:this.quality});return this}setConfig(t={}){t.qualityPreset!==void 0&&this.setQuality(t.qualityPreset);let{qualityPreset:e,...i}=t;this.config={...this.config,...ue(i),visibility:{...this.config.visibility,...i.visibility||{}},sharedLighting:{...this.config.sharedLighting,...i.sharedLighting||{}}},this.configOverrides={...this.configOverrides,...ue(i),visibility:{...this.configOverrides.visibility||{},...i.visibility||{}},sharedLighting:{...this.configOverrides.sharedLighting||{},...i.sharedLighting||{}}};for(let n of this.#t.values())n.applySettings(i),n.offscreenOptimizationEnabled=this.config.offscreenOptimization!==!1;return this._automaticRecord&&i.sharedLighting&&this.lightManager.setSettings(this.config.sharedLighting),this}getConfig(){return ue(this.config)}getActiveCount(){return this.#t.size}setAdaptiveQuality(t={}){this.adaptiveQuality={...this.adaptiveQuality,...t};this.lightManager?.setActiveLimit?.(this.adaptiveQuality.maxDynamicLights);for(let e of this.#t.values())e.setAdaptiveQuality(this.adaptiveQuality);return this}getPerformanceStatus(){let t={activeSmokeParticles:0,activeDecorativeParticles:0,activeLightningBranches:0,activeGroundArcs:0,illuminatedPointLights:this.lightManager?.diagnostics?.().nonzeroLights??0};for(let e of this.#t.values()){t.activeSmokeParticles+=e.smoke?.activeCount||0;t.activeDecorativeParticles+=(e.sparks?.activeCount||0)+(e.stormCloud?.activeCount||0);t.activeLightningBranches+=(e.proceduralBeam?.visiblePrimary||0)+(e.proceduralBeam?.visibleSecondary||0);t.activeGroundArcs+=e.groundArcs?.activeArcs||0}return t}stopAll(){for(let t of this.#t.values())t.stop();return this}clear(){for(let t of this.#t.keys())this._remove(t);return this}stopAllImmediate(){return this.clear()}_has(t){return this.#t.has(t)}retainShaderProgramsFor(t){let e=this.#t.get(t);return e&&this._retainRepresentativeMaterials(e),this}_retainRepresentativeMaterials(t){if(this._retainedMaterials.length)return;let e=new Set;t.object3D.traverse(i=>{let n=i.material;n&&(Array.isArray(n)?n:[n]).forEach(s=>e.add(s))});for(let i of e){if(this._retainedMaterials.length>=13){i.dispose();continue}let n=i.dispose,s=Object.prototype.hasOwnProperty.call(i,"dispose");i.dispose=()=>{};this._retainedMaterials.push({material:i,dispose:n,hadOwnDispose:s})}}_releaseRetainedMaterials(){for(let t of this._retainedMaterials)t.hadOwnDispose?t.material.dispose=t.dispose:delete t.material.dispose,t.dispose.call(t.material);this._retainedMaterials.length=0}_remove(t){let e=this.#t.get(t);return e?(this.#t.delete(t),e.isFinished()&&this._retainRepresentativeMaterials(e),e.isFinished()||e.stopImmediate(),this.scene.remove(e.object3D),e.dispose(),!0):!1}_releaseTextures(){if(!(!this._textureReferencesHeld||!this.textureUrls)){for(let t of Object.values(this.textureUrls))xn(t);this._textureReferencesHeld=!1,this.textures=null,this.initialized=!1}}dispose(){if(this.disposed)return;this.clear(),this._releaseRetainedMaterials(),this._releaseTextures(),this.disposed=!0;let t=this._automaticRecord;t&&(t.systems.delete(this),t.updateOwner===this&&(t.updateOwner=t.systems.values().next().value||null,t.updateOwner&&(t.updateOwner.managesLightManagerUpdates=!0)),t.systems.size||(t.manager.dispose(),d.automaticScenes.delete(this.scene)),this._automaticRecord=null)}};import{ParticleLightManager as Qm}from"./ParticleLightManager.js";import{THUNDERBOLT_CONFIG as eg,THUNDERBOLT_QUALITY_PRESETS as ig,ThunderBoltDefaults as ng,ThunderBoltQualityPresets as sg,thunderBoltConfig as rg}from"./config.js";export{Qm as ParticleLightManager,eg as THUNDERBOLT_CONFIG,ig as THUNDERBOLT_QUALITY_PRESETS,ng as ThunderBoltDefaults,Rn as ThunderBoltEffect,An as ThunderBoltHandle,sg as ThunderBoltQualityPresets,Rn as ThunderBoltSystem,rg as thunderBoltConfig};
/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
