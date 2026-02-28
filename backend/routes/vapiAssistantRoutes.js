const express = require('express');
const {
  createAssistantWithClonedVoiceController,
  getAssistantsController,
  getAssistantController,
  deleteAssistantController,
} = require('../controllers/vapiAssistantController');

const router = express.Router();

router.post('/create-assistant', createAssistantWithClonedVoiceController);
router.get('/assistants', getAssistantsController);
router.post('/assistant', getAssistantController);
router.post('/delete-assistant', deleteAssistantController);

module.exports = router;
