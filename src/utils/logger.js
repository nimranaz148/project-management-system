import winston from "winston";

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

const transports = [
    // Hosting platforms (Render, Railway, Docker) collect stdout, so always log to the console
    new winston.transports.Console({
        silent: isTest,
        format: isProd ? winston.format.json() : winston.format.combine(winston.format.colorize(), winston.format.simple()),
    }),
];

// Local development also keeps log files
if (!isProd && !isTest) {
    transports.push(
        new winston.transports.File({ filename: "logs/error.log", level: "error" }),
        new winston.transports.File({ filename: "logs/combined.log" })
    );
}

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || "info",
    format: winston.format.combine(winston.format.timestamp(), winston.format.errors({ stack: true }), winston.format.json()),
    transports,
});

export default logger;
