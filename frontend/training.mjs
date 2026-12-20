// All names and offers here are fictional. No scheduled records are read or written.
export const sampleText = [
  "УЧЕБНЫЙ ПРИМЕР  •  «Линия мяча»  •  Подберите ракетку для первой игры в падел",
  "УЧЕБНЫЙ ПРИМЕР  •  Кафе «Третий сет»  •  После матча загляните за ягодным морсом",
];

function poster(cafe) {
  const canvas = document.createElement("canvas");
  canvas.width = 576;
  canvas.height = 768;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0,0,576,768);
  gradient.addColorStop(0,cafe ? "#b14d26" : "#004b68");
  gradient.addColorStop(1,cafe ? "#642344" : "#071f40");
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,576,768);
  ctx.textAlign = "center";
  function label(str,y,size,color="#fff") {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px Arial";
    ctx.fillText(str,288,y,530);
  }
  label("УЧЕБНЫЙ ПРИМЕР",76,34,"#ffde79");
  ctx.save();
  ctx.translate(288,300);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 20;
  ctx.lineCap = "round";
  ctx.fillStyle = "#ffcb53";
  if (cafe) {
    ctx.beginPath();ctx.arc(93,13,59,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.roundRect(-130,-55,240,180,[12,12,70,70]);ctx.fill();
    for(const x of [-60,0,60]) {
      ctx.beginPath();ctx.moveTo(x,-95);ctx.bezierCurveTo(x+30,-135,x-30,-145,x,-178);ctx.stroke();
    }
  } else {
    ctx.rotate(.55);
    ctx.beginPath();ctx.moveTo(0,30);ctx.lineTo(0,170);ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-54,101,126,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle="#123553";
    for(const x of [-45,0,45]) for(const y of [-115,-73,-31,11]){
      ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
  label(cafe ? "КАФЕ" : "СПОРТМАГАЗИН",528,34,"#ffde79");
  label(cafe ? "Третий сет" : "Линия мяча",615,78);
  label(cafe ? "Морс после игры" : "Ракетки для падела",705,44);
  return canvas.toDataURL("image/png");
}
let posters;
export function trainingList({own, banners, text}) {
  if (own) return {builtins:true,images:[],news:["Арена76  •  Свои объявления снова в эфире  •  Играйте вместе на vb.arena76.top"]};
  posters ??= [poster(false),poster(true)];
  return {builtins:false,images:banners ? posters : [],news:text ? sampleText : []};
}
