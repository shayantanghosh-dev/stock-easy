import { randomUUID } from 'node:crypto';
import { ShopStatus, SubscriptionStatus, UserRole } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { hashPassword } from '../../utils/password';
import { ServiceUnavailableError } from '../../utils/AppError';

export const DEMO_SHOP_ID = '3ca5f821-81ce-40e1-b88a-b2ee988180b2';
export const DEMO_USER_ID = '5aeadca1-9ac2-483b-8dc3-dacdb02535e6';
export const DEMO_EMAIL = 'portfolio-guest@stockeasy.test';

export async function ensurePortfolioDemo() {
  const existing = await prisma.user.findUnique({ where: { id: DEMO_USER_ID }, include: { shop: true } });
  if(existing) {
    if(existing.email !== DEMO_EMAIL || existing.shopId !== DEMO_SHOP_ID || existing.role !== UserRole.shop_owner ||
       !existing.isActive || existing.shop?.licenseNumber !== 'PORTFOLIO-DEMO-NOT-A-LICENSE' ||
       existing.shop.status !== ShopStatus.approved) throw new ServiceUnavailableError('Sample workspace unavailable');
    return existing;
  }
  const passwordHash = await hashPassword(randomUUID()+randomUUID());
  // Serialize first-time seeding; never alter or adopt an unrelated tenant.
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(817221)`;
    const found=await tx.user.findUnique({where:{id:DEMO_USER_ID},include:{shop:true}});
    if(found) {
      if(found.email!==DEMO_EMAIL || found.shopId!==DEMO_SHOP_ID || found.role!==UserRole.shop_owner ||
         !found.isActive || found.shop?.licenseNumber!=='PORTFOLIO-DEMO-NOT-A-LICENSE' ||
         found.shop.status!==ShopStatus.approved) throw new ServiceUnavailableError('Sample workspace unavailable');
      return found;
    }
    const day=(offset:number)=>{const date=new Date();date.setUTCDate(date.getUTCDate()+offset);return date;};
    const user=await tx.user.create({data:{id:DEMO_USER_ID,email:DEMO_EMAIL,passwordHash,fullName:'Portfolio Guest',role:UserRole.shop_owner}});
    const shop=await tx.shop.create({data:{id:DEMO_SHOP_ID,ownerUserId:user.id,name:'Sample Pharmacy — Demo',licenseNumber:'PORTFOLIO-DEMO-NOT-A-LICENSE',status:ShopStatus.approved,subscriptionStatus:SubscriptionStatus.active,address:'Synthetic demonstration only',city:'Demo City'}});
    await tx.user.update({where:{id:user.id},data:{shopId:shop.id}});
    const dealer=await tx.dealer.create({data:{shopId:shop.id,name:'Sample Medical Supplier',email:'supplier@example.test'}});
    const catalog = [
      {name:'Cetirizine',strength:'10mg',form:'tablet',category:'Antihistamine',unit:'tablet',reorderLevel:25,batches:[{days:22,qty:20,price:'2.50'},{days:720,qty:70,price:'2.80'}]},
      {name:'ORS Sachet',strength:'21.8g',form:'sachet',category:'Rehydration',unit:'sachet',reorderLevel:15,batches:[{days:360,qty:9,price:'18.00'}]},
      {name:'Vitamin C',strength:'500mg',form:'tablet',category:'Supplement',unit:'tablet',reorderLevel:20,batches:[{days:180,qty:45,price:'4.20'}]},
      {name:'Demo bandage',strength:'5cm',form:'roll',category:'First aid',unit:'roll',reorderLevel:10,batches:[{days:-10,qty:12,price:'35.00'},{days:720,qty:30,price:'38.00'}]},
    ];
    for(const [i,item] of catalog.entries()) {
      const {batches,...fields}=item;
      const medicine=await tx.medicine.create({data:{...fields,shopId:shop.id}});
      for(const [j,b] of batches.entries()){
        const sold=i===0&&j===0?2:0;
        const batch=await tx.batch.create({data:{shopId:shop.id,medicineId:medicine.id,dealerId:dealer.id,batchNumber:`SAMPLE-${i+1}-${j+1}`,expiryDate:day(b.days),quantityReceived:b.qty+sold,quantityRemaining:b.qty,mrp:b.price,costPrice:'1.00'}});
        if(sold){
          const bill=await tx.bill.create({data:{shopId:shop.id,billNumber:1,soldById:user.id,customerName:'Sample counter sale',subtotal:'5.00',total:'5.00',paymentMethod:'cash'}});
          const line=await tx.billItem.create({data:{shopId:shop.id,billId:bill.id,batchId:batch.id,medicineId:medicine.id,quantity:2,unitPrice:'2.50',lineTotal:'5.00'}});
          await tx.stockMovement.create({data:{shopId:shop.id,batchId:batch.id,medicineId:medicine.id,billId:bill.id,billItemId:line.id,change:-2,reason:'sale',createdById:user.id}});
        }
      }
    }
    return tx.user.findUniqueOrThrow({where:{id:user.id},include:{shop:true}});
  });
}
