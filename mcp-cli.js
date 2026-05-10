#!/usr/bin/env node
import { spawn } from "child_process";

const [, , toolName, argsJson = "{}"] = process.argv;

if (!toolName) {
    console.error("Usage: node mcp-cli.js <toolName> [jsonArgs]");
    process.exit(1);
}

let args;
try {
    args = JSON.parse(argsJson);
} catch (error) {
    console.error("Invalid JSON for tool arguments:", error.message);
    process.exit(1);
}

const request = {
    jsonrpc: "2.0",
    id: Date.now(),
    method: "tools/call",
    params: { name: toolName, arguments: args },
};

const mcp = spawn("node", ["dist/index.js"], { stdio: ["pipe", "pipe", "pipe"] });
let stdout = "";
let stderr = "";

mcp.stdin.write(JSON.stringify(request) + "\n");
mcp.stdin.end();

mcp.stdout.on("data", (chunk) => {
    stdout += chunk.toString();
});

mcp.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
});

mcp.on("error", (error) => {
    console.error("Failed to start MCP process:", error.message);
    process.exit(1);
});

mcp.on("close", (code) => {
    if (stderr.trim()) {
        console.error(stderr.trim());
    }

    if (code !== 0) {
        process.exit(code);
    }

    if (!stdout.trim()) {
        return;
    }

    try {
        const response = JSON.parse(stdout);
        const content = response.result?.content;
        if (Array.isArray(content)) {
            const text = content
                .map((item) => (typeof item === "object" ? item.text || JSON.stringify(item) : item))
                .join("\n");
            console.log(text);
        } else if (typeof content === "string") {
            console.log(content);
        } else if (content != null) {
            console.log(JSON.stringify(content, null, 2));
        } else {
            console.log(JSON.stringify(response, null, 2));
        }
    } catch (error) {
        console.error("Failed to parse MCP response:", error.message);
        console.log(stdout);
        process.exit(1);
    }
});
