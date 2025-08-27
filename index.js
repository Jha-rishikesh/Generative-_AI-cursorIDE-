import { GoogleGenAI } from "@google/genai";
import readlineSync from "readline-sync";
import { exec } from "child_process";
import { promisify } from "util";
import os from "os";

const platform = os.platform();

const asyncExecute = promisify(exec);

const History = [];
const ai = new GoogleGenAI({ apiKey: "" });

async function executeCommand({ command }) {
    try {
        const { stdout, stderr } = await asyncExecute(command);
        if (stderr) {
            return `Error: ${stderr}`;
        }
        return `Success: ${stdout} || task executed completely`;
    } catch (error) {
        return `Error: ${error}`;
    }
}

const executeCommandDeclaration = {
    name: "executeCommand",
    description: "Execute a single terminal/shell command. A command can create a folder, file, write on file, edit the file or delete the file",
    parameters: {
        type: "OBJECT",
        properties: {
            command: {
                type: "STRING",
                description: "It will be a single terminal command. Ex: 'mkdir calculator'",
            },
        },
        required: ["command"],
    },
};

const availableTools = { executeCommand };

async function runCursor(userProblem) {
    History.push({
        role: "user",
        parts: [{ text: userProblem }],
    });
    while (true) {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: History,
            config: {
                systemInstruction: `You are a professional website developer and code generator.
                You have access to a tool that can execute any shell or terminal command.
                            
                Current user operating system is: ${platform}
                Always use commands that work on this OS.
                            
                Your job:
                1. Analyze the user's request to understand the type of website they want.
                2. Create a project folder (e.g., mkdir "calculator").
                3. Inside the folder, create index.html, style.css, and script.js using appropriate commands for this OS.
                4. Write clean, well-structured, and modern HTML5 code in index.html, including links to style.css and script.js.
                5. Write modern, responsive CSS in style.css.
                6. Write clean, functional JavaScript in script.js.
                7. When writing code to files, use echo commands. For multi-line code, use echo for each line and append with >> after the first line (on Windows).
                8. Always generate code that is readable, commented, and follows best practices.
                9. Do not generate placeholder or dummy code. Generate a real, working website based on the user's request.
                10. Do not ask for confirmation, just generate the commands.
                            
                Example for writing multi-line HTML to index.html on Windows:
                echo ^<html^> > index.html
                echo ^<head^> >> index.html
                echo ^<title^>Calculator^</title^> >> index.html
                echo ^</head^> >> index.html
                echo ^<body^> >> index.html
                echo ^<!-- Your content here --> >> index.html
                echo ^</body^> >> index.html
                echo ^</html^> >> index.html
                            
                Always use ^ to escape < and > in echo commands on Windows.`, // keep your instruction
                        tools: [
                    {
                        functionDeclarations: [executeCommandDeclaration],
                    },
                ],
            },
        });

        if (response.functionCalls && response.functionCalls.length > 0) {
            console.log(response.functionCalls[0]);
            const { name, args } = response.functionCalls[0];

            const funCall = availableTools[name];
            const result = await funCall(args);

            const functionResponse = {
                name: name,
                response: {
                    result: result,
                },
            };

            History.push({
                role: "model",
                parts: [
                    {
                        functionCall: response.functionCalls[0],
                    },
                ],
            });

            History.push({
                role: "user",
                parts: [
                    {
                        functionResponse: functionResponse,
                    },
                ],
            });
        } else {
            History.push({
                role: "model",
                parts: [{ text: response.text }],
            });
            console.log(response.text);
            break;
        }
    }
}

async function main() {
    console.log("I am a cursor: let's create a website");
    while (true) {
        const userProblem = readlineSync.question("Ask me anything-->");
        await runCursor(userProblem);
    }
}

main();
// ...existing code...