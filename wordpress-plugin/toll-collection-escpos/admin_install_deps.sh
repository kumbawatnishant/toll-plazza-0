#!/usr/bin/env bash
set -euo pipefail

# admin_install_deps.sh
# Safe helper script for an administrator to fix Homebrew permissions
# and install PHP + Composer for testing the Toll Collection plugin.
# Usage (as admin): sudo bash admin_install_deps.sh

TARGET_USER=${SUDO_USER:-$(whoami)}

echo "This script will:
  - change ownership of common Homebrew directories to: $TARGET_USER
  - ensure write permission on /usr/local/Cellar
  - run: brew update && brew install php composer

Run this script only if you understand the changes and trust the user: $TARGET_USER
"

read -p "Proceed? (y/N): " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
  echo "Aborted by user."
  exit 1
fi

if [[ $EUID -ne 0 ]]; then
  echo "This script must be run with sudo/root. Example: sudo bash admin_install_deps.sh"
  exit 2
fi

BREW_DIRS=(
  /usr/local/Cellar
  /usr/local/Frameworks
  /usr/local/Homebrew
  /usr/local/bin
  /usr/local/etc
  /usr/local/lib
  /usr/local/sbin
  /usr/local/share
  /usr/local/var/homebrew/linked
  /usr/local/var/homebrew/locks
  /usr/local/var/log
)

echo "Setting ownership of Homebrew directories to: $TARGET_USER"
for d in "${BREW_DIRS[@]}"; do
  if [[ -e "$d" ]]; then
    echo "chown -R $TARGET_USER $d"
    chown -R "$TARGET_USER" "$d"
  else
    echo "Skipping missing dir: $d"
  fi
done

if [[ -d "/usr/local/Cellar" ]]; then
  echo "chmod u+w /usr/local/Cellar"
  chmod u+w /usr/local/Cellar
fi

echo "Attempting to run: brew update && brew install php composer"
if ! command -v brew >/dev/null 2>&1; then
  echo "Homebrew not found. Please install Homebrew first: https://brew.sh/"
  exit 3
fi

brew update
brew install php composer || {
  echo "brew install failed. Inspect output above; you may need to run these commands manually as the admin."
  exit 4
}

echo "Installation complete. To verify, run as the target user (not root):"
echo "  sudo -u $TARGET_USER -H php -v"
echo "  sudo -u $TARGET_USER -H composer -V"

echo "Next (as $TARGET_USER):"
echo "  php -l /path/to/wp/content/plugins/toll-collection-escpos/toll-collection-escpos.php"
echo "  cd /path/to/wp/content/plugins/toll-collection-escpos && composer require mike42/escpos-php"

echo "Done."
