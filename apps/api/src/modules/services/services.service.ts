import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { FoliosService } from '../folios/folios.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { CreateServiceOrderDto } from './dto/create-service-order.dto';

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly folios: FoliosService,
  ) {}

  async listCatalog(propertyId: string) {
    return this.prisma.service.findMany({ where: { propertyId, isActive: true }, orderBy: { name: 'asc' } });
  }

  async createCatalogItem(propertyId: string, dto: CreateServiceDto) {
    return this.prisma.service.create({ data: { propertyId, ...dto } });
  }

  async listOrders(propertyId: string) {
    return this.prisma.serviceOrder.findMany({
      where: { propertyId },
      include: { service: true, room: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOrder(propertyId: string, createdByUserId: string, dto: CreateServiceOrderDto) {
    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
    if (!service || service.propertyId !== propertyId) {
      throw new NotFoundException('Service not found.');
    }
    const quantity = dto.quantity ?? 1;
    const totalAmount = Math.round(Number(service.price) * quantity * 100) / 100;

    if (dto.chargeToRoom) {
      await this.folios.chargeActiveStayByRoom(propertyId, dto.roomId!, {
        description: `${service.name} x${quantity}`,
        amount: totalAmount,
        department: 'services',
      });
    }

    return this.prisma.serviceOrder.create({
      data: {
        propertyId,
        serviceId: dto.serviceId,
        roomId: dto.roomId,
        quantity,
        totalAmount,
        chargedToRoom: !!dto.chargeToRoom,
        createdByUserId,
      },
    });
  }
}
