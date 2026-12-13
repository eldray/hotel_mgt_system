import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { GuestRelationsService } from './guest-relations.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { UpdateComplaintDto } from './dto/update-complaint.dto';

@Controller('properties/:propertyId')
export class GuestRelationsController {
  constructor(private readonly guestRelations: GuestRelationsService) {}

  @Get('feedback')
  @RequirePermission('feedback.view')
  async listFeedback(@Param('propertyId') propertyId: string) {
    return this.guestRelations.listFeedback(propertyId);
  }

  @Post('feedback')
  @RequirePermission('feedback.create')
  async submitFeedback(@Param('propertyId') propertyId: string, @Body() dto: SubmitFeedbackDto) {
    return this.guestRelations.submitFeedback(propertyId, dto);
  }

  @Get('complaints')
  @RequirePermission('complaints.view')
  async listComplaints(@Param('propertyId') propertyId: string, @Query('status') status?: string) {
    return this.guestRelations.listComplaints(propertyId, status);
  }

  @Post('complaints')
  @RequirePermission('complaints.create')
  async createComplaint(@Param('propertyId') propertyId: string, @Body() dto: CreateComplaintDto) {
    return this.guestRelations.createComplaint(propertyId, dto);
  }

  @Post('complaints/:id/status')
  @RequirePermission('complaints.edit')
  async updateComplaint(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateComplaintDto,
  ) {
    return this.guestRelations.updateComplaint(propertyId, id, dto);
  }
}
