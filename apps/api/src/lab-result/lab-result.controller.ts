import { Controller, Get, Post, Body, Param, Patch, UseGuards, Req } from '@nestjs/common';
import { LabResultService } from './lab-result.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole, LabResultStatus } from '@hospital/database';

@Controller('lab-result')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LabResultController {
    constructor(private readonly labResultService: LabResultService) { }

    @Get('billing/:billingId')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async getTestsByBillingId(@Param('billingId') billingId: string) {
        return this.labResultService.getTestsByBillingId(billingId);
    }

    @Post('billing/:billingId/ensure-samples')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async ensureSamples(@Param('billingId') billingId: string) {
        return this.labResultService.ensureSamplesForBilling(billingId);
    }

    @Get('barcode/:barcode')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async getByBarcode(@Param('barcode') barcode: string) {
        return this.labResultService.getByBarcode(barcode);
    }

    // Removed obsolete getTemplate route

    @Post(':sampleId/draft')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async saveDraft(
        @Param('sampleId') sampleId: string,
        @Body() body: { resultData: any, remarks?: string, report?: string },
        @Req() req: any
    ) {
        return this.labResultService.upsertResult(
            sampleId,
            body.resultData,
            LabResultStatus.IN_PROGRESS,
            body.remarks || '',
            req.user.id,
            body.report
        );
    }

    @Post(':sampleId/submit')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async submitResult(
        @Param('sampleId') sampleId: string,
        @Body() body: { resultData: any, remarks?: string, report?: string },
        @Req() req: any
    ) {
        return this.labResultService.upsertResult(
            sampleId,
            body.resultData,
            LabResultStatus.COMPLETED,
            body.remarks || '',
            req.user.id,
            body.report
        );
    }

    @Post(':sampleId/recollect')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async recollectSample(@Param('sampleId') sampleId: string) {
        return this.labResultService.recollectSample(sampleId);
    }

    @Get('pending-review')
    @Roles(UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.XRAY_REPORT, UserRole.USG_REPORT)
    async getPendingReview() {
        return this.labResultService.getPendingReview();
    }

    @Post(':sampleId/verify')
    @Roles(UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT)
    async verifyResult(
        @Param('sampleId') sampleId: string,
        @Body() body: { remarks?: string, report?: string },
        @Req() req: any
    ) {
        return this.labResultService.verifyResult(sampleId, req.user.id, body?.remarks, body?.report);
    }

    @Post(':sampleId/reject')
    @Roles(UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.USG_REPORT, UserRole.XRAY_REPORT)
    async rejectResult(
        @Param('sampleId') sampleId: string,
        @Body() body: { remarks: string },
        @Req() req: any
    ) {
        return this.labResultService.rejectResult(sampleId, body.remarks);
    }

    @Post('ai/assist')
    @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.LAB_TECHNICIAN, UserRole.DOCTOR, UserRole.USG_REPORT, UserRole.XRAY_REPORT, UserRole.RECEPTIONIST)
    async aiAssist(@Body() body: any, @Req() req: any) {
        return this.labResultService.aiAssist(body, req.user?.id || 'user');
    }
}
