const express = require("express");

const router = express.Router();

const {
    register,
    login,
    getMe
} = require("../controllers/authController");

const validate = require("../middleware/validate");
const { validateRegistration, validateLogin } = require("../validation/authSchemas");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", validate(validateRegistration), register);

router.post("/login", validate(validateLogin), login);

router.get("/me", protect, getMe);

module.exports = router;