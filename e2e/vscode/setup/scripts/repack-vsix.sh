#!/bin/bash
set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
E2E_VSIX="$PROJECT_ROOT/e2e/vscode/setup/vsix/e2e-salesforce-metadata-visualizer-vscode-1.0.0.vsix"
DIST_DIR="$PROJECT_ROOT/dist/plugins"
TEMP_DIR="$PROJECT_ROOT/e2e/vscode/setup/tmp"

echo "🔧 E2E VSIX Repacking Script"
echo "============================"

# Parse command line arguments
DOWNLOAD_FLAG=false
if [ "$1" == "--download" ]; then
    DOWNLOAD_FLAG=true
    echo "📥 Download mode enabled"
fi

# Step 1: Handle E2E VSIX
if [ ! -f "$E2E_VSIX" ] || [ "$DOWNLOAD_FLAG" == "true" ]; then
    if [ "$DOWNLOAD_FLAG" == "true" ]; then
        echo "📥 Downloading latest VSIX from GitHub..."

        # GitHub repository configuration - This is to be revisited once we have packages published
        GITHUB_REPO="forcedotcom/salesforce-metadata-visualizer"
        GITHUB_API="https://api.github.com/repos/$GITHUB_REPO"

        # Check if curl is available
        if ! command -v curl &> /dev/null; then
            echo "❌ Error: curl is required for downloading VSIX"
            exit 1
        fi

        # Check if jq is available
        if ! command -v jq &> /dev/null; then
            echo "❌ Error: jq is required for parsing GitHub API response"
            echo "   Install with: brew install jq (macOS) or apt-get install jq (Linux)"
            exit 1
        fi

        # Prepare curl headers (add auth token if available)
        CURL_HEADERS=()
        if [ -n "$GITHUB_TOKEN" ]; then
            echo "🔐 Using GitHub authentication token"
            CURL_HEADERS=("-H" "Authorization: token $GITHUB_TOKEN")
        fi

        # Get latest release information
        echo "🔍 Fetching latest release information..."
        LATEST_RELEASE=$(curl -s "${CURL_HEADERS[@]}" "$GITHUB_API/releases/latest")

        if [ $? -ne 0 ] || [ -z "$LATEST_RELEASE" ]; then
            echo "❌ Error: Failed to fetch release information from GitHub"
            echo "   Repository: $GITHUB_REPO"
            exit 1
        fi

        # Extract VSIX download URL
        VSIX_URL=$(echo "$LATEST_RELEASE" | jq -r '.assets[] | select(.name | endswith(".vsix")) | .browser_download_url' | head -1)
        VSIX_NAME=$(echo "$LATEST_RELEASE" | jq -r '.assets[] | select(.name | endswith(".vsix")) | .name' | head -1)
        RELEASE_TAG=$(echo "$LATEST_RELEASE" | jq -r '.tag_name')

        if [ -z "$VSIX_URL" ] || [ "$VSIX_URL" == "null" ]; then
            echo "❌ Error: No VSIX asset found in latest release"
            echo "   This usually means the packages haven't been published yet"
            echo "   Please manually place a VSIX file at: $BASE_VSIX"
            exit 1
        fi

        echo "📥 Found VSIX: $VSIX_NAME (Release: $RELEASE_TAG)"
        echo "🔗 URL: $VSIX_URL"

        # Create directory if it doesn't exist
        mkdir -p "$(dirname "$E2E_VSIX")"

        # Download VSIX
        echo "⬇️  Downloading..."
        curl -L -o "$E2E_VSIX" "$VSIX_URL"

        if [ $? -ne 0 ]; then
            echo "❌ Error: Failed to download VSIX"
            exit 1
        fi

        # Verify download
        if [ ! -f "$E2E_VSIX" ] || [ ! -s "$E2E_VSIX" ]; then
            echo "❌ Error: Downloaded file is empty or doesn't exist"
            exit 1
        fi

        DOWNLOAD_SIZE=$(ls -lh "$E2E_VSIX" | awk '{print $5}')
        echo "✅ Successfully downloaded: $E2E_VSIX ($DOWNLOAD_SIZE)"

    else
        echo "❌ Error: No e2e VSIX found at: $E2E_VSIX"
        echo "   Options:"
        echo "   1. Place a VSIX file at: $E2E_VSIX"
        echo "   2. Run with --download flag: npm run vs:e2e:getvsix"
        exit 1
    fi
fi

# Step 2: Validate prerequisites
if [ ! -d "$DIST_DIR" ]; then
    echo "❌ Error: Plugins not built. Run 'npm run build' first"
    echo "   Looking for: $DIST_DIR"
    exit 1
fi

# Check if we have plugin UI folders
PLUGIN_COUNT=0
for plugin_dir in "$DIST_DIR"/*; do
    if [ -d "$plugin_dir" ]; then
        plugin=$(basename "$plugin_dir")
        if [ -d "$plugin_dir/ui" ]; then
            PLUGIN_COUNT=$((PLUGIN_COUNT + 1))
        fi
    fi
done

if [ $PLUGIN_COUNT -eq 0 ]; then
    echo "❌ Error: No plugin UI folders found in $DIST_DIR"
    echo "   Make sure 'npm run build' completed successfully"
    exit 1
fi

echo "✅ Found $PLUGIN_COUNT plugin(s) with UI folders"

# Step 3: Extract e2e VSIX
echo "📦 Extracting e2e VSIX for modification..."
rm -rf "$TEMP_DIR"
mkdir -p "$TEMP_DIR"
unzip -q "$E2E_VSIX" -d "$TEMP_DIR"

# Step 5: Copy plugin UI folders
echo "🔄 Copying plugin UI folders..."
for plugin_dir in "$DIST_DIR"/*; do
    if [ -d "$plugin_dir" ]; then
        plugin=$(basename "$plugin_dir")
        if [ -d "$plugin_dir/ui" ]; then
            echo "  ✅ Copying $plugin/ui"

            # Create target directory
            mkdir -p "$TEMP_DIR/extension/dist/plugins/$plugin"

            # Remove existing UI folder if present
            rm -rf "$TEMP_DIR/extension/dist/plugins/$plugin/ui"

            # Copy new UI folder
            cp -r "$plugin_dir/ui" "$TEMP_DIR/extension/dist/plugins/$plugin/"
        else
            echo "  ⚠️  Skipping $plugin (no UI folder found)"
        fi
    fi
done

# Step 5: Repackage VSIX in place
echo "📦 Repacking e2e VSIX with updated plugins..."
cd "$TEMP_DIR"
zip -qr "$E2E_VSIX" .
cd - > /dev/null

# Step 6: Cleanup
echo "🧹 Cleaning up temporary files..."
rm -rf "$TEMP_DIR"

# Step 7: Verify output
if [ -f "$E2E_VSIX" ]; then
    SIZE=$(ls -lh "$E2E_VSIX" | awk '{print $5}')
    echo "✅ Successfully updated: $E2E_VSIX ($SIZE)"
    echo ""
    echo "🔄 Installing updated extension..."

    # Auto-install the repacked VSIX
    cd "$PROJECT_ROOT"
    npx extest install-vsix -f "$E2E_VSIX" -e e2e/vscode/setup/isolated-extensions

    if [ $? -eq 0 ]; then
        echo "✅ Extension installed successfully"
        echo ""
        echo "🚀 Ready for E2E testing!"
        echo "   Use: npm run vs:e2e:run"
    else
        echo "❌ Error: Failed to install extension"
        exit 1
    fi
else
    echo "❌ Error: Failed to update VSIX"
    exit 1
fi