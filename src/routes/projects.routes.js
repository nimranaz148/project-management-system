import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireProjectMember, requireProjectAdmin } from "../middlewares/project.middleware.js";
import { validate, schemas } from "../middlewares/validate.middleware.js";
import {
    createProject,
    listMyProjects,
    getProjectDetails,
    updateProject,
    deleteProject,
    listArchivedProjects,
    restoreProject,
} from "../controllers/projects.controllers.js";

const router = express.Router();

router.use(verifyJWT);

// /api/v1/project
router.route("/").post(validate(schemas.createProject), createProject).get(listMyProjects);

router.get("/archived/list", listArchivedProjects);
router.patch("/:projectId/restore", restoreProject);

router
    .route("/:projectId")
    .get(requireProjectMember, getProjectDetails)
    .put(requireProjectMember, requireProjectAdmin, validate(schemas.updateProject), updateProject)
    .delete(requireProjectMember, requireProjectAdmin, deleteProject);

export default router;
