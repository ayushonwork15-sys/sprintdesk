const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const AppError = require('../utils/AppError');
const {
  isGeminiConfigured,
  getConfiguredModel,
  buildWorkspaceContext,
  generateCopilotReply,
} = require('../services/aiService');

const getAiStatus = asyncHandler(async (req, res) => {
  const workspaceContext = await buildWorkspaceContext(req.user);

  return sendResponse(res, {
    statusCode: 200,
    message: 'AI Copilot status retrieved successfully.',
    data: {
      geminiConfigured: isGeminiConfigured(),
      model: isGeminiConfigured() ? getConfiguredModel() : 'MongoDB Live Insights',
      mode: isGeminiConfigured() ? 'gemini' : 'local-insights',
      workspaceStats: workspaceContext.stats,
      projects: workspaceContext.projects.slice(0, 6),
    },
  });
});

const chatWithCopilot = asyncHandler(async (req, res) => {
  const { message, history = [] } = req.body;

  try {
    const result = await generateCopilotReply({
      message: message.trim(),
      history,
      user: req.user,
    });

    return sendResponse(res, {
      statusCode: 200,
      message: 'Response generated successfully.',
      data: {
        reply: result.reply,
        mode: result.mode,
        model: result.model,
        contextSummary: result.contextSummary,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    throw new AppError(
      `SprintDesk AI request failed: ${err.message}`,
      502
    );
  }
});

module.exports = { getAiStatus, chatWithCopilot };
