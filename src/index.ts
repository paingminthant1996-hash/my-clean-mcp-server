#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import axios from "axios";
import * as cheerio from "cheerio";
import { readdir, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { z } from "zod";

const server = new McpServer({
    name: "Simple Clean MCP",
    version: "1.0.0"
});

// Tool 1: Hello world tool
server.registerTool(
    "say-hello",
    {
        title: "Say hello",
        description: "Returns a greeting message",
        inputSchema: {
            name: z.string().optional().default("User")
        }
    },
    async ({ name }) => {
        return {
            content: [{ type: "text", text: `Hello, ${name}! from MCP Server` }]
        };
    }
);

// အသစ်ထပ်ထည့်မယ့် get-time tool
server.registerTool(
    "get-time",
    {
        title: "Get current time",
        description: "Returns current server time",
        inputSchema: {}
    },
    async () => {
        return {
            content: [{ type: "text", text: `Current time: ${new Date().toISOString()}` }]
        };
    }
);

// create-project tool
server.registerTool(
    "create-project",
    {
        title: "Create new project folder",
        description: "Creates a directory and initializes git",
        inputSchema: { projectName: z.string() }
    },
    async ({ projectName }) => {
        try {
            await mkdir(projectName, { recursive: true });
            await new Promise<void>((resolve, reject) => {
                const git = spawn("git", ["init"], { cwd: projectName, stdio: "ignore" });
                git.on("error", reject);
                git.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`git init exited ${code}`))));
            });
            return { content: [{ type: "text", text: `Project '${projectName}' created.` }] };
        } catch (error: any) {
            return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
        }
    }
);

// list-projects tool
server.registerTool(
    "list-projects",
    {
        title: "List all projects",
        description: "Shows all directories in current path",
        inputSchema: {}
    },
    async () => {
        try {
            const entries = await readdir(".", { withFileTypes: true });
            const projects = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
            return {
                content: [{ type: "text", text: projects.length ? projects.join("\n") : "No projects" }]
            };
        } catch (error: any) {
            return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
        }
    }
);

// browser-automation tool
server.registerTool(
    "browser-automation",
    {
        title: "Browser automation helper",
        description: "Fetches a URL and extracts content using Axios + Cheerio",
        inputSchema: {
            url: z.string().url(),
            selector: z.string().optional()
        }
    },
    async ({ url, selector }) => {
        try {
            const response = await axios.get(url, {
                headers: {
                    "User-Agent": "Mozilla/5.0 (compatible; MCP-Tool/1.0)"
                }
            });

            const $ = cheerio.load(response.data);
            const title = $("title").first().text().trim();
            const headings = ["h1", "h2", "h3"].flatMap((tag) =>
                $(tag)
                    .slice(0, 3)
                    .map((_, el) => $(el).text().trim())
                    .get()
            );

            const contentLines: string[] = [];
            if (title) {
                contentLines.push(`Title: ${title}`);
            }

            if (selector) {
                const matches = $(selector).toArray().map((el) => $(el).text().trim()).filter(Boolean);
                if (matches.length) {
                    contentLines.push(`Selector: ${selector}`);
                    contentLines.push(...matches.slice(0, 10));
                } else {
                    contentLines.push(`No elements found for selector: ${selector}`);
                }
            } else {
                if (headings.length) {
                    contentLines.push("Headings:");
                    contentLines.push(...headings);
                }
                const firstParagraph = $("p").first().text().trim();
                if (firstParagraph) {
                    contentLines.push("First paragraph:");
                    contentLines.push(firstParagraph.slice(0, 400));
                }
            }

            return {
                content: [{ type: "text", text: contentLines.join("\n") }]
            };
        } catch (error: any) {
            return { content: [{ type: "text", text: `Error fetching URL: ${error.message}` }], isError: true };
        }
    }
);

server.registerTool(
    "scrape-images",
    {
        title: "Scrape images from a URL",
        description: "Extracts image URLs from a webpage",
        inputSchema: { url: z.string().url() }
    },
    async ({ url }) => {
        try {
            const { data } = await axios.get(url);
            const $ = cheerio.load(data);
            const images = $("img").map((_, el) => $(el).attr("src")).get();
            return { content: [{ type: "text", text: images.slice(0, 10).join("\n") }] };
        } catch (error: any) {
            return { content: [{ type: "text", text: `Error scraping images: ${error.message}` }], isError: true };
        }
    }
);

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Simple MCP Server is running on stdio");
}

main().catch(console.error);