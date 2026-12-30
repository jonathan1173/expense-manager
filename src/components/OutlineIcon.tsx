import {View} from 'react-native';

type Point=[number,number];
type Drawing={lines:Point[][];circles?:[number,number,number][]};
const drawings:Record<string,Drawing>={
  '🎓':{lines:[[[2,9],[12,4],[22,9],[12,14],[2,9]],[[6,11],[6,17],[12,20],[18,17],[18,11]],[[22,9],[22,17]]]},
  '🎁':{lines:[[[3,10],[21,10],[21,14],[3,14],[3,10]],[[5,14],[5,22],[19,22],[19,14]],[[12,10],[12,22]],
    [[12,10],[6,9],[4,6],[6,4],[9,5],[12,10],[15,5],[18,4],[20,6],[18,9],[12,10]]]},
  '🛒':{lines:[[[2,12],[22,12],[19,21],[5,21],[2,12]],[[6,12],[9,5],[12,4],[15,6],[17,12]],
    [[8,15],[9,19]],[[12,15],[12,19]],[[16,15],[15,19]]]},
  '♧':{circles:[[8,6,2.5],[17,7,2.5]],lines:[[[4,17],[4,12],[7,10],[10,10],[12,14]],[[13,15],[14,11],[18,11],[21,14],[21,18]],[[7,14],[7,22]],[[10,15],[10,22]],[[16,15],[16,22]],[[19,17],[19,22]]]},
  '◈':{lines:[[[4,21],[4,10],[6,8],[9,8],[11,10],[11,21],[4,21]],[[6,8],[6,4],[9,4],[9,8]],
    [[14,21],[14,7],[16,5],[20,5],[22,7],[22,21],[14,21]],[[16,5],[16,2],[20,2],[20,5]]]},
  '🚗':{circles:[[6,18,2],[18,18,2]],lines:[[[3,16],[3,12],[6,10],[8,6],[16,6],[19,10],[21,12],[21,16],[3,16]],[[6,10],[19,10]]]},
  '✚':{lines:[[[9,3],[15,3],[15,9],[21,9],[21,15],[15,15],[15,21],[9,21],[9,15],[3,15],[3,9],[9,9],[9,3]]]},
  '⌂':{lines:[[[2,11],[12,3],[22,11]],[[5,9],[5,21],[19,21],[19,9]],[[10,21],[10,14],[14,14],[14,21]]]},
  'bank':{lines:[[[2,8],[12,3],[22,8],[2,8]],[[4,20],[20,20]],[[2,23],[22,23]],[[6,10],[6,18]],[[12,10],[12,18]],[[18,10],[18,18]]]},
  'card':{lines:[[[3,6],[21,6],[22,8],[22,19],[2,19],[2,8],[3,6]],[[2,10],[22,10]],[[5,15],[11,15]]]},
  '💼':{lines:[[[3,8],[21,8],[21,21],[3,21],[3,8]],[[8,8],[8,4],[16,4],[16,8]],[[3,13],[21,13]]]},
  '💵':{circles:[[12,12,5]],lines:[[[2,6],[22,6],[22,18],[2,18],[2,6]],[[12,9],[12,15]]]},
};
export function OutlineIcon({icon,size}: {icon:string;size:number}) {
  const drawing=drawings[icon]??drawings['card'];
  const scale=size/24, stroke=Math.max(1.2,scale*1.2);
  return <View style={{width:size,height:size}}>
    {drawing.lines.flatMap((line,j)=>line.slice(1).map(([x2,y2],i)=>{
      const [x1,y1]=line[i], dx=(x2-x1)*scale, dy=(y2-y1)*scale, length=Math.hypot(dx,dy);
      return <View key={`l${j}-${i}`} style={{position:'absolute',backgroundColor:'#fff',height:stroke,width:length,
        left:(x1+x2)*scale/2-length/2,top:(y1+y2)*scale/2-stroke/2,
        transform:[{rotate:`${Math.atan2(dy,dx)}rad`}],borderRadius:stroke/2}}/>;
    }))}
    {drawing.circles?.map(([x,y,r],i)=><View key={`c${i}`} style={{position:'absolute',left:(x-r)*scale,top:(y-r)*scale,
      width:r*2*scale,height:r*2*scale,borderRadius:r*scale,borderWidth:stroke,borderColor:'#fff'}}/>)}
  </View>;
}
