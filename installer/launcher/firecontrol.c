/*
 * Fire Control launcher stub for Windows.
 *
 * Serves the installed Vite production build on http://127.0.0.1:1212/
 * and opens the station in the default browser (Edge or Chrome in app
 * mode when available).
 *
 * When a desktop shell is present, this stub hands off to it:
 *   FireControl-Desktop.exe
 *   desktop\FireControl.exe
 *
 * Point FIRECONTROL_DESKTOP_EXE at the packaged desktop shell, or drop
 * that executable beside this stub, once the desktop worker lands.
 */

#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0601

#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#define STATION_PORT 1212
#define STATION_URL L"http://127.0.0.1:1212/"
#define MUTEX_NAME L"Local\\FireControlStationV10_2"
#define REQ_MAX 8192
#define PATH_MAX_UTF8 2048

static wchar_t g_install_dir[MAX_PATH];
static wchar_t g_web_root[MAX_PATH];

static void show_error(const wchar_t *text) {
    MessageBoxW(NULL, text, L"Fire Control", MB_OK | MB_ICONERROR);
}

static int file_exists(const wchar_t *path) {
    DWORD attr = GetFileAttributesW(path);
    return attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY);
}

static int dir_exists(const wchar_t *path) {
    DWORD attr = GetFileAttributesW(path);
    return attr != INVALID_FILE_ATTRIBUTES && (attr & FILE_ATTRIBUTE_DIRECTORY);
}

static void dirname_of_module(wchar_t *out, DWORD cap) {
    DWORD n = GetModuleFileNameW(NULL, out, cap);
    if (n == 0 || n >= cap) {
        out[0] = L'\0';
        return;
    }
    for (DWORD i = n; i > 0; i--) {
        if (out[i - 1] == L'\\' || out[i - 1] == L'/') {
            out[i - 1] = L'\0';
            return;
        }
    }
}

static int try_launch_desktop_shell(void) {
    wchar_t candidate[MAX_PATH];
    const wchar_t *rel[] = {
        L"FireControl-Desktop.exe",
        L"desktop\\FireControl.exe",
        L"FireControl-Desktop\\FireControl.exe",
    };

    for (size_t i = 0; i < sizeof(rel) / sizeof(rel[0]); i++) {
        _snwprintf(candidate, MAX_PATH, L"%s\\%s", g_install_dir, rel[i]);
        candidate[MAX_PATH - 1] = L'\0';
        if (file_exists(candidate)) {
            HINSTANCE rc = ShellExecuteW(NULL, L"open", candidate, NULL, g_install_dir, SW_SHOWNORMAL);
            return ((INT_PTR)rc > 32) ? 1 : 0;
        }
    }
    return 0;
}

static int try_browser_app(const wchar_t *exe) {
    wchar_t args[512];
    if (!file_exists(exe)) {
        return 0;
    }
    _snwprintf(args, 512, L"--app=%s --new-window", STATION_URL);
    args[511] = L'\0';
    HINSTANCE rc = ShellExecuteW(NULL, L"open", exe, args, NULL, SW_SHOWNORMAL);
    return ((INT_PTR)rc > 32) ? 1 : 0;
}

static void open_station_window(void) {
    wchar_t path[MAX_PATH];
    const wchar_t *edge_suffix[] = {
        L"\\Microsoft\\Edge\\Application\\msedge.exe",
    };
    const wchar_t *chrome_suffix[] = {
        L"\\Google\\Chrome\\Application\\chrome.exe",
    };
    DWORD n;

    n = GetEnvironmentVariableW(L"ProgramFiles(x86)", path, MAX_PATH);
    if (n > 0 && n < MAX_PATH) {
        wchar_t exe[MAX_PATH];
        _snwprintf(exe, MAX_PATH, L"%s%s", path, edge_suffix[0]);
        exe[MAX_PATH - 1] = L'\0';
        if (try_browser_app(exe)) {
            return;
        }
        _snwprintf(exe, MAX_PATH, L"%s%s", path, chrome_suffix[0]);
        exe[MAX_PATH - 1] = L'\0';
        if (try_browser_app(exe)) {
            return;
        }
    }

    n = GetEnvironmentVariableW(L"ProgramFiles", path, MAX_PATH);
    if (n > 0 && n < MAX_PATH) {
        wchar_t exe[MAX_PATH];
        _snwprintf(exe, MAX_PATH, L"%s%s", path, edge_suffix[0]);
        exe[MAX_PATH - 1] = L'\0';
        if (try_browser_app(exe)) {
            return;
        }
        _snwprintf(exe, MAX_PATH, L"%s%s", path, chrome_suffix[0]);
        exe[MAX_PATH - 1] = L'\0';
        if (try_browser_app(exe)) {
            return;
        }
    }

    n = GetEnvironmentVariableW(L"LocalAppData", path, MAX_PATH);
    if (n > 0 && n < MAX_PATH) {
        wchar_t exe[MAX_PATH];
        _snwprintf(exe, MAX_PATH, L"%s%s", path, chrome_suffix[0]);
        exe[MAX_PATH - 1] = L'\0';
        if (try_browser_app(exe)) {
            return;
        }
    }

    ShellExecuteW(NULL, L"open", STATION_URL, NULL, NULL, SW_SHOWNORMAL);
}

static int hex_value(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}

static void url_decode(const char *in, char *out, size_t cap) {
    size_t o = 0;
    for (size_t i = 0; in[i] && o + 1 < cap; i++) {
        if (in[i] == '%' && hex_value(in[i + 1]) >= 0 && hex_value(in[i + 2]) >= 0) {
            out[o++] = (char)((hex_value(in[i + 1]) << 4) | hex_value(in[i + 2]));
            i += 2;
        } else if (in[i] == '+') {
            out[o++] = ' ';
        } else {
            out[o++] = in[i];
        }
    }
    out[o] = '\0';
}

static int path_is_safe(const char *path) {
    if (!path[0] || path[0] != '/') {
        return 0;
    }
    if (strstr(path, "..") != NULL) {
        return 0;
    }
    for (const char *p = path; *p; p++) {
        unsigned char c = (unsigned char)*p;
        if (c < 32 || c == '\\' || c == ':') {
            return 0;
        }
    }
    return 1;
}

static const char *mime_for(const char *path) {
    const char *dot = strrchr(path, '.');
    if (!dot) return "application/octet-stream";
    if (_stricmp(dot, ".html") == 0 || _stricmp(dot, ".htm") == 0) return "text/html; charset=utf-8";
    if (_stricmp(dot, ".js") == 0 || _stricmp(dot, ".mjs") == 0) return "text/javascript; charset=utf-8";
    if (_stricmp(dot, ".css") == 0) return "text/css; charset=utf-8";
    if (_stricmp(dot, ".json") == 0) return "application/json; charset=utf-8";
    if (_stricmp(dot, ".svg") == 0) return "image/svg+xml";
    if (_stricmp(dot, ".png") == 0) return "image/png";
    if (_stricmp(dot, ".jpg") == 0 || _stricmp(dot, ".jpeg") == 0) return "image/jpeg";
    if (_stricmp(dot, ".ico") == 0) return "image/x-icon";
    if (_stricmp(dot, ".woff") == 0) return "font/woff";
    if (_stricmp(dot, ".woff2") == 0) return "font/woff2";
    if (_stricmp(dot, ".ttf") == 0) return "font/ttf";
    if (_stricmp(dot, ".map") == 0) return "application/json";
    if (_stricmp(dot, ".wasm") == 0) return "application/wasm";
    if (_stricmp(dot, ".txt") == 0) return "text/plain; charset=utf-8";
    if (_stricmp(dot, ".webp") == 0) return "image/webp";
    return "application/octet-stream";
}

static int utf8_to_wide(const char *in, wchar_t *out, int cap) {
    return MultiByteToWideChar(CP_UTF8, 0, in, -1, out, cap);
}

static void send_all(SOCKET s, const char *buf, int len) {
    int sent = 0;
    while (sent < len) {
        int n = send(s, buf + sent, len - sent, 0);
        if (n <= 0) {
            return;
        }
        sent += n;
    }
}

static void send_status(SOCKET s, int code, const char *reason, const char *body) {
    char header[512];
    int body_len = (int)strlen(body);
    int n = _snprintf(header, sizeof(header),
                      "HTTP/1.1 %d %s\r\n"
                      "Content-Type: text/plain; charset=utf-8\r\n"
                      "Content-Length: %d\r\n"
                      "Connection: close\r\n"
                      "Cache-Control: no-store\r\n"
                      "\r\n",
                      code, reason, body_len);
    if (n > 0) {
        send_all(s, header, n);
        send_all(s, body, body_len);
    }
}

static int resolve_file(const char *url_path, wchar_t *out, int cap, int *is_index) {
    char decoded[PATH_MAX_UTF8];
    char relative[PATH_MAX_UTF8];
    wchar_t wide_rel[PATH_MAX_UTF8];
    const char *use = url_path;

    *is_index = 0;
    url_decode(url_path, decoded, sizeof(decoded));
    if (!path_is_safe(decoded)) {
        return 0;
    }

    if (strcmp(decoded, "/") == 0) {
        use = "/index.html";
        *is_index = 1;
    } else {
        use = decoded;
    }

    /* Drop the leading slash and convert to Windows separators. */
    snprintf(relative, sizeof(relative), "%s", use + 1);
    for (char *p = relative; *p; p++) {
        if (*p == '/') {
            *p = '\\';
        }
    }

    if (!utf8_to_wide(relative, wide_rel, PATH_MAX_UTF8)) {
        return 0;
    }
    _snwprintf(out, cap, L"%s\\%s", g_web_root, wide_rel);
    out[cap - 1] = L'\0';

    if (file_exists(out)) {
        return 1;
    }

    /* SPA fallback: unknown routes without a file extension serve index.html. */
    if (strchr(relative, '.') == NULL) {
        _snwprintf(out, cap, L"%s\\index.html", g_web_root);
        out[cap - 1] = L'\0';
        *is_index = 1;
        return file_exists(out);
    }
    return 0;
}

static void serve_file(SOCKET s, const wchar_t *path, const char *url_path, int head_only) {
    HANDLE h = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    LARGE_INTEGER size;
    char header[768];
    char chunk[8192];
    DWORD read = 0;
    int n;

    if (h == INVALID_HANDLE_VALUE) {
        send_status(s, 404, "Not Found", "Not found");
        return;
    }
    if (!GetFileSizeEx(h, &size) || size.QuadPart < 0 || size.QuadPart > 64 * 1024 * 1024) {
        CloseHandle(h);
        send_status(s, 500, "Internal Server Error", "Unable to read file");
        return;
    }

    n = _snprintf(header, sizeof(header),
                  "HTTP/1.1 200 OK\r\n"
                  "Content-Type: %s\r\n"
                  "Content-Length: %lld\r\n"
                  "Connection: close\r\n"
                  "Cache-Control: no-cache\r\n"
                  "\r\n",
                  mime_for(url_path), (long long)size.QuadPart);
    if (n > 0) {
        send_all(s, header, n);
    }
    if (!head_only) {
        while (ReadFile(h, chunk, sizeof(chunk), &read, NULL) && read > 0) {
            send_all(s, chunk, (int)read);
        }
    }
    CloseHandle(h);
}

static void handle_client(SOCKET client) {
    char req[REQ_MAX];
    int got = 0;
    char method[8];
    char url[PATH_MAX_UTF8];
    char path[PATH_MAX_UTF8];
    wchar_t file[MAX_PATH];
    int is_index = 0;
    int head_only = 0;

    while (got < REQ_MAX - 1) {
        int n = recv(client, req + got, REQ_MAX - 1 - got, 0);
        if (n <= 0) {
            break;
        }
        got += n;
        req[got] = '\0';
        if (strstr(req, "\r\n\r\n") != NULL) {
            break;
        }
    }
    req[got] = '\0';

    if (sscanf(req, "%7s %2047s", method, url) != 2) {
        send_status(client, 400, "Bad Request", "Bad request");
        return;
    }
    if (strcmp(method, "GET") == 0) {
        head_only = 0;
    } else if (strcmp(method, "HEAD") == 0) {
        head_only = 1;
    } else {
        send_status(client, 405, "Method Not Allowed", "Method not allowed");
        return;
    }

    snprintf(path, sizeof(path), "%s", url);
    char *q = strchr(path, '?');
    if (q) {
        *q = '\0';
    }

    if (!resolve_file(path, file, MAX_PATH, &is_index)) {
        send_status(client, 404, "Not Found", "Not found");
        return;
    }
    serve_file(client, file, is_index ? "/index.html" : path, head_only);
}

static SOCKET bind_station_socket(int *already_running) {
    SOCKET sock;
    struct sockaddr_in addr;
    BOOL exclusive = TRUE;

    *already_running = 0;
    sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (sock == INVALID_SOCKET) {
        return INVALID_SOCKET;
    }
    setsockopt(sock, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, (const char *)&exclusive, sizeof(exclusive));

    memset(&addr, 0, sizeof(addr));
    addr.sin_family = AF_INET;
    addr.sin_port = htons(STATION_PORT);
    inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);

    if (bind(sock, (struct sockaddr *)&addr, sizeof(addr)) == SOCKET_ERROR) {
        int err = WSAGetLastError();
        closesocket(sock);
        if (err == WSAEADDRINUSE) {
            *already_running = 1;
        }
        return INVALID_SOCKET;
    }
    if (listen(sock, 16) == SOCKET_ERROR) {
        closesocket(sock);
        return INVALID_SOCKET;
    }
    return sock;
}

int WINAPI wWinMain(HINSTANCE inst, HINSTANCE prev, PWSTR cmd, int show) {
    HANDLE mutex;
    WSADATA wsa;
    SOCKET server;
    int already_running = 0;
    (void)inst;
    (void)prev;
    (void)cmd;
    (void)show;

    dirname_of_module(g_install_dir, MAX_PATH);
    if (!g_install_dir[0]) {
        show_error(L"Fire Control could not determine its install folder.");
        return 1;
    }

    if (try_launch_desktop_shell()) {
        return 0;
    }

    _snwprintf(g_web_root, MAX_PATH, L"%s\\web", g_install_dir);
    g_web_root[MAX_PATH - 1] = L'\0';
    if (!dir_exists(g_web_root)) {
        _snwprintf(g_web_root, MAX_PATH, L"%s\\dist", g_install_dir);
        g_web_root[MAX_PATH - 1] = L'\0';
    }
    if (!dir_exists(g_web_root)) {
        show_error(L"The Fire Control station files were not found.\nReinstall Fire Control and try again.");
        return 1;
    }

    mutex = CreateMutexW(NULL, TRUE, MUTEX_NAME);
    if (mutex && GetLastError() == ERROR_ALREADY_EXISTS) {
        open_station_window();
        CloseHandle(mutex);
        return 0;
    }

    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        show_error(L"Fire Control could not start Windows sockets.");
        return 1;
    }

    server = bind_station_socket(&already_running);
    if (server == INVALID_SOCKET) {
        if (already_running) {
            open_station_window();
            WSACleanup();
            return 0;
        }
        show_error(L"Fire Control could not listen on port 1212.\nClose the other programme using that port and try again.");
        WSACleanup();
        return 1;
    }

    open_station_window();

    for (;;) {
        SOCKET client = accept(server, NULL, NULL);
        if (client == INVALID_SOCKET) {
            continue;
        }
        handle_client(client);
        shutdown(client, SD_BOTH);
        closesocket(client);
    }
}
