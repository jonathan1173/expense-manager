import {ShoppingCart,Clapperboard,Shirt,Phone,PiggyBank,GraduationCap,Gift,Users,Footprints,Car,Plus,House,Zap,MoreHorizontal,Landmark,CreditCard,BriefcaseBusiness,Banknote,Shapes,Store} from 'lucide-react-native';
const icons:Record<string,typeof ShoppingCart>={
 shopping:ShoppingCart,'🛒':ShoppingCart,leisure:Clapperboard,clothing:Shirt,phone:Phone,
 savings:PiggyBank,'🎓':GraduationCap,'🎁':Gift,'♧':Users,'◈':Footprints,'🚗':Car,
 '✚':Plus,'⌂':House,'⚡':Zap,'●':MoreHorizontal,bank:Landmark,card:CreditCard,
 '💼':BriefcaseBusiness,'💵':Banknote,'▣':Store
};
export function OutlineIcon({icon,size,color='#ffffff'}:{icon:string;size:number;color?:string}) {
 const Icon=icons[icon]??Shapes;
 return <Icon size={size} color={color} strokeWidth={1.8}/>;
}

