import { Router } from 'express';
import { getAuditLogs } from '../controllers/auditLog.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, authorizeRoles('Admin'), getAuditLogs);

export default router;
