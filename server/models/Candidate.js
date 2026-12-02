const mongoose = require("mongoose");
const { isValidEmail, EMAIL_ERROR_MESSAGE } = require("../validation/email");
const APPLICATION_STATUSES = require("../constants/applicationStatus");

const candidateSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            validate: { validator: isValidEmail, message: EMAIL_ERROR_MESSAGE }
        },

        passwordHash: {
            type: String,
            required: true,
            select: false
        },

        role: {
            type: String,
            enum: ["admin", "candidate"],
            default: "candidate",
            required: true
        },

        jobRole: {
            type: String,
            trim: true,
            required: function () {
                return this.role === "candidate";
            }
        },

        currentStatus: {
            type: String,
            enum: APPLICATION_STATUSES,
            default: "Applied",
            required: true
        }
    },
    {
        timestamps: true
    }
);

candidateSchema.index({ currentStatus: 1 });

module.exports = mongoose.model("Candidate", candidateSchema);