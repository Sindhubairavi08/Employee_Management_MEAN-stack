
const fs = require('fs');
const path = require('path');

const ROOT = path.join(process.cwd(), 'Frontend', 'src');
const OUTPUT = 'client-api-inventory.json';

const endpoints = [];
const scannedFiles = [];

function scanDirectory(dir) {
    if (!fs.existsSync(dir)) return;

    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, item.name);

        if (item.isDirectory()) {
            scanDirectory(fullPath);
        } else if (item.isFile() && item.name.endsWith('.ts')) {
            scanFile(fullPath);
        }
    }
}

function scanFile(filePath) {
    const source = fs.readFileSync(filePath, 'utf8');
    scannedFiles.push(filePath);

    // Find baseURL declarations
    const baseMatch = source.match(
        /baseURL\s*=\s*["'`]([^"'`]+)["'`]/
    );

    const baseURL = baseMatch ? baseMatch[1] : null;

    // Find Angular HttpClient calls
    const regex = /this\.http\.(get|post|put|delete|patch)\s*\(\s*([^,\n]+)/g;

    let match;

    while ((match = regex.exec(source)) !== null) {
        const method = match[1].toUpperCase();
        let url = match[2].trim().replace(/\)\s*$/, '');

        if (baseURL) {
            url = url.replace(/this\.baseURL|\bbaseURL\b/g, baseURL);
        }

        // Resolve dynamic ID values
        url = url.replace(/`\$\{([^}]+)\}`/g, (_, value) =>
            `/:${value.trim().replace(/^_id$/, 'id')}`
        );

        url = url.replace(/`\/\$\{([^}]+)\}`/g, (_, value) =>
            `/:${value.trim().replace(/^_id$/, 'id')}`
        );

        url = url.replace(/`/g, '');
        // Remove trailing JavaScript syntax characters
        url = url.replace(/[);]+$/, '').trim();
        
        url = url.replace(/\s*\+\s*/g, '');
        url = url.replace(/\/:id$/, '/:id');

        const line = source.slice(0, match.index).split('\n').length;

        endpoints.push({
            method,
            url,
            file: path.relative(process.cwd(), filePath),
            line
        });
    }
}

scanDirectory(ROOT);

const report = {
    total_endpoints: endpoints.length,
    scanned_files: scannedFiles.length,
    endpoints
};

fs.writeFileSync(OUTPUT, JSON.stringify(report, null, 2));

console.log('Angular API Discovery Completed');
console.log(`Files scanned: ${report.scanned_files}`);
console.log(`API calls discovered: ${report.total_endpoints}`);
console.log(`Report generated: ${OUTPUT}`);
