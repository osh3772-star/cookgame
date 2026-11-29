// OvercookedLauncher - auto-update launcher for Overcooked2URP.
// Design: docs "업데이트런처-설계-2026-11-29" (GitHub Releases based, full-zip swap).
// Single-file C# 5 (.NET Framework 4.8, csc.exe). GUI by default, headless CLI modes for tests:
//   --auto     self-update -> check -> update if newer -> launch game (fail-open)
//   --check    print local/remote versions (exit 0 up-to-date, 10 update available, 3 check failed)
//   --update   update only, no launch (exit 0 ok, 2 failed, 3 no remote/check failed)
//   --run      launch installed game only
//   --restore  roll back to game.prev
//   --version  print launcher + installed game version
// Exit codes (auto): 0 launched, 2 update failed but launched, 3 nothing to launch, 42 self-update restarted.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("Overcooked Launcher")]
[assembly: AssemblyProduct("Overcooked2URP")]
[assembly: AssemblyVersion("1.0.0")]
[assembly: AssemblyFileVersion("1.0.0")]

namespace OvercookedLauncher
{
    internal static class Log
    {
        private static readonly object Gate = new object();
        public static string LogPath;

        public static void Write(string msg)
        {
            string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + msg;
            lock (Gate)
            {
                try { Console.WriteLine(line); } catch { }
                try
                {
                    if (LogPath != null) File.AppendAllText(LogPath, line + Environment.NewLine);
                }
                catch { }
            }
        }
    }

    internal sealed class Config
    {
        public string Owner = "osh3772-star";
        public string Repo = "overcook";
        public string ApiBase = "https://api.github.com";
        public bool AllowDrafts = false;
        public string TokenFile = "launcher-token.txt";

        public static Config Load(string rootDir)
        {
            var cfg = new Config();
            string path = Path.Combine(rootDir, "launcher-config.json");
            try
            {
                if (File.Exists(path))
                {
                    var d = Json.Parse(File.ReadAllText(path));
                    cfg.Owner = Json.Str(d, "owner", cfg.Owner);
                    cfg.Repo = Json.Str(d, "repo", cfg.Repo);
                    cfg.ApiBase = Json.Str(d, "apiBase", cfg.ApiBase);
                    cfg.AllowDrafts = Json.Bool(d, "allowDrafts", cfg.AllowDrafts);
                    cfg.TokenFile = Json.Str(d, "tokenFile", cfg.TokenFile);
                }
            }
            catch (Exception ex) { Log.Write("config load failed, using defaults: " + ex.Message); }
            return cfg;
        }

        public string ReadToken(string rootDir)
        {
            try
            {
                string p = TokenFile;
                if (!Path.IsPathRooted(p)) p = Path.Combine(rootDir, p);
                if (File.Exists(p))
                {
                    string t = File.ReadAllText(p).Trim();
                    return t.Length > 0 ? t : null;
                }
            }
            catch { }
            return null;
        }
    }

    internal static class Json
    {
        private static readonly JavaScriptSerializer Ser = new JavaScriptSerializer();

        public static Dictionary<string, object> Parse(string text)
        {
            return Ser.Deserialize<Dictionary<string, object>>(text);
        }

        public static object[] ParseArray(string text)
        {
            return Ser.Deserialize<object[]>(text);
        }

        public static string Str(Dictionary<string, object> d, string key, string fallback)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v != null) return Convert.ToString(v);
            return fallback;
        }

        public static long Long(Dictionary<string, object> d, string key, long fallback)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v != null)
            {
                try { return Convert.ToInt64(v); } catch { return fallback; }
            }
            return fallback;
        }

        public static bool Bool(Dictionary<string, object> d, string key, bool fallback)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v != null)
            {
                try { return Convert.ToBoolean(v); } catch { return fallback; }
            }
            return fallback;
        }
    }

    internal sealed class GameVersionInfo
    {
        public string Version;
        public long BuildNumber;
        public string Commit;

        public static GameVersionInfo ReadFrom(string versionJsonPath)
        {
            try
            {
                if (!File.Exists(versionJsonPath)) return null;
                var d = Json.Parse(File.ReadAllText(versionJsonPath));
                return new GameVersionInfo
                {
                    Version = Json.Str(d, "version", null),
                    BuildNumber = Json.Long(d, "buildNumber", 0),
                    Commit = Json.Str(d, "commit", null)
                };
            }
            catch { return null; }
        }
    }

    internal sealed class Manifest
    {
        public int Schema;
        public string GameVersion;
        public long BuildNumber;
        public string Commit;
        public string ZipAsset;
        public long ZipBytes;
        public string ZipSha256;
        public string LauncherVersion;
        public string LauncherSha256;

        public static Manifest Parse(string text)
        {
            var d = Json.Parse(text);
            return new Manifest
            {
                Schema = (int)Json.Long(d, "schema", 1),
                GameVersion = Json.Str(d, "gameVersion", null),
                BuildNumber = Json.Long(d, "buildNumber", 0),
                Commit = Json.Str(d, "commit", null),
                ZipAsset = Json.Str(d, "zipAsset", null),
                ZipBytes = Json.Long(d, "zipBytes", 0),
                ZipSha256 = Json.Str(d, "zipSha256", null),
                LauncherVersion = Json.Str(d, "launcherVersion", null),
                LauncherSha256 = Json.Str(d, "launcherSha256", null)
            };
        }
    }

    internal sealed class RemoteRelease
    {
        public string Tag;
        public Manifest Manifest;
        public long ZipAssetId;
        public long LauncherAssetId; // 0 when absent
    }

    internal sealed class GitHubClient
    {
        private readonly Config _cfg;
        private readonly string _token;
        private readonly string _ua;

        public GitHubClient(Config cfg, string token, string launcherVersion)
        {
            _cfg = cfg;
            _token = token;
            _ua = "OvercookedLauncher/" + launcherVersion;
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        }

        private HttpClient NewClient(TimeSpan timeout)
        {
            var handler = new HttpClientHandler();
            handler.AllowAutoRedirect = false;
            var client = new HttpClient(handler);
            client.Timeout = timeout;
            return client;
        }

        private HttpRequestMessage NewApiRequest(HttpMethod method, string url)
        {
            var req = new HttpRequestMessage(method, url);
            req.Headers.Add("User-Agent", _ua);
            req.Headers.Add("Accept", "application/vnd.github+json");
            if (_token != null) req.Headers.Add("Authorization", "Bearer " + _token);
            return req;
        }

        public async Task<string> GetString(string url)
        {
            using (var client = NewClient(TimeSpan.FromSeconds(15)))
            {
                string current = url;
                for (int i = 0; i < 5; i++)
                {
                    bool sameHost = new Uri(current).Host.Equals(new Uri(_cfg.ApiBase).Host, StringComparison.OrdinalIgnoreCase);
                    using (var req = sameHost ? NewApiRequest(HttpMethod.Get, current)
                                              : new HttpRequestMessage(HttpMethod.Get, current))
                    {
                        if (!sameHost) req.Headers.Add("User-Agent", _ua);
                        using (var resp = await client.SendAsync(req))
                        {
                            if ((int)resp.StatusCode >= 300 && (int)resp.StatusCode < 400 && resp.Headers.Location != null)
                            {
                                current = resp.Headers.Location.ToString();
                                continue;
                            }
                            if (!resp.IsSuccessStatusCode)
                                throw new Exception("GitHub API " + (int)resp.StatusCode + " for " + url);
                            return await resp.Content.ReadAsStringAsync();
                        }
                    }
                }
                throw new Exception("too many redirects: " + url);
            }
        }

        // Downloads a release asset to destPath (.part semantics handled by caller).
        public async Task DownloadAsset(long assetId, string destPath, Action<int> progress)
        {
            string url = _cfg.ApiBase.TrimEnd('/') + "/repos/" + _cfg.Owner + "/" + _cfg.Repo + "/releases/assets/" + assetId;
            using (var client = NewClient(Timeout.InfiniteTimeSpan))
            {
                HttpResponseMessage resp;
                using (var req = NewApiRequest(HttpMethod.Get, url))
                {
                    req.Headers.Remove("Accept");
                    req.Headers.Add("Accept", "application/octet-stream");
                    resp = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead);
                }
                try
                {
                    if ((int)resp.StatusCode >= 300 && (int)resp.StatusCode < 400 && resp.Headers.Location != null)
                    {
                        string loc = resp.Headers.Location.ToString();
                        resp.Dispose();
                        using (var req2 = new HttpRequestMessage(HttpMethod.Get, loc))
                        {
                            req2.Headers.Add("User-Agent", _ua);
                            resp = await client.SendAsync(req2, HttpCompletionOption.ResponseHeadersRead);
                        }
                    }
                    if (!resp.IsSuccessStatusCode)
                        throw new Exception("asset download HTTP " + (int)resp.StatusCode);
                    long total = resp.Content.Headers.ContentLength.HasValue ? resp.Content.Headers.ContentLength.Value : -1;
                    using (var src = await resp.Content.ReadAsStreamAsync())
                    using (var dst = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.None))
                    {
                        var buf = new byte[81920];
                        long done = 0;
                        int n;
                        while ((n = await src.ReadAsync(buf, 0, buf.Length)) > 0)
                        {
                            await dst.WriteAsync(buf, 0, n);
                            done += n;
                            if (progress != null && total > 0) progress((int)(done * 100 / total));
                        }
                    }
                }
                finally
                {
                    if (resp != null) resp.Dispose();
                }
            }
        }

        public async Task<string> DownloadAssetToString(long assetId)
        {
            string tmp = Path.Combine(Path.GetTempPath(), "oc2-manifest-" + Guid.NewGuid().ToString("N") + ".json");
            try
            {
                await DownloadAsset(assetId, tmp, null);
                return File.ReadAllText(tmp);
            }
            finally
            {
                try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
            }
        }

        // Finds the release with the highest manifest buildNumber among visible releases.
        public async Task<RemoteRelease> FindLatest()
        {
            string url = _cfg.ApiBase.TrimEnd('/') + "/repos/" + _cfg.Owner + "/" + _cfg.Repo + "/releases?per_page=20";
            string json = await GetString(url);
            object[] releases = Json.ParseArray(json);
            RemoteRelease best = null;
            foreach (object item in releases)
            {
                var rel = item as Dictionary<string, object>;
                if (rel == null) continue;
                bool draft = Json.Bool(rel, "draft", false);
                bool prerelease = Json.Bool(rel, "prerelease", false);
                if ((draft || prerelease) && !_cfg.AllowDrafts) continue;
                object assetsObj;
                if (!rel.TryGetValue("assets", out assetsObj)) continue;
                var assets = assetsObj as object[];
                if (assets == null) continue;
                long manifestId = 0, zipId = 0, launcherId = 0;
                string zipNameWanted = null;
                var assetByName = new Dictionary<string, long>();
                foreach (object a in assets)
                {
                    var ad = a as Dictionary<string, object>;
                    if (ad == null) continue;
                    string name = Json.Str(ad, "name", "");
                    long id = Json.Long(ad, "id", 0);
                    assetByName[name] = id;
                    if (name == "manifest.json") manifestId = id;
                    if (name == "OvercookedLauncher.exe") launcherId = id;
                }
                if (manifestId == 0) continue;
                string manifestText = await DownloadAssetToString(manifestId);
                Manifest mf = Manifest.Parse(manifestText);
                if (mf.ZipAsset != null && assetByName.TryGetValue(mf.ZipAsset, out zipId)) { zipNameWanted = mf.ZipAsset; }
                if (zipId == 0) continue;
                if (best == null || mf.BuildNumber > best.Manifest.BuildNumber)
                {
                    best = new RemoteRelease
                    {
                        Tag = Json.Str(rel, "tag_name", ""),
                        Manifest = mf,
                        ZipAssetId = zipId,
                        LauncherAssetId = launcherId
                    };
                }
            }
            return best;
        }
    }

    internal static class HashUtil
    {
        public static string Sha256File(string path)
        {
            using (var sha = SHA256.Create())
            using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read))
            {
                byte[] h = sha.ComputeHash(fs);
                var sb = new StringBuilder();
                foreach (byte b in h) sb.Append(b.ToString("x2"));
                return sb.ToString();
            }
        }
    }

    internal sealed class Updater
    {
        public readonly string RootDir;
        public readonly Config Cfg;
        public Action<string> OnStatus;
        public Action<int> OnProgress;

        public Updater(string rootDir)
        {
            RootDir = rootDir;
            Cfg = Config.Load(rootDir);
        }

        public string GameDir { get { return Path.Combine(RootDir, "game"); } }
        public string PrevDir { get { return Path.Combine(RootDir, "game.prev"); } }
        public string StagingDir { get { return Path.Combine(RootDir, ".staging"); } }
        public string RootVersionPath { get { return Path.Combine(RootDir, "version.json"); } }
        public string SelfExePath { get { return Assembly.GetExecutingAssembly().Location; } }
        public string SelfOldPath { get { return Path.Combine(RootDir, "OvercookedLauncher.old.exe"); } }
        public string SelfNewPath { get { return Path.Combine(RootDir, "OvercookedLauncher.new.exe"); } }
        public string GameExePath { get { return Path.Combine(GameDir, "Overcooked2URP.exe"); } }

        public string LauncherVersion
        {
            get { return Assembly.GetExecutingAssembly().GetName().Version.ToString(); }
        }

        private void Status(string s)
        {
            Log.Write(s);
            if (OnStatus != null) OnStatus(s);
        }

        private void Progress(int pct)
        {
            if (OnProgress != null) OnProgress(pct);
        }

        public GitHubClient CreateClient()
        {
            return new GitHubClient(Cfg, Cfg.ReadToken(RootDir), LauncherVersion);
        }

        // Startup recovery: game missing but prev present -> restore prev as game.
        // Also clears stale self-update leftovers and interrupted-download .part files.
        public void RecoverIfNeeded()
        {
            try
            {
                if (!Directory.Exists(GameDir) && Directory.Exists(PrevDir))
                {
                    Directory.Move(PrevDir, GameDir);
                    SyncRootVersion();
                    Status("recovered: game.prev restored as game");
                }
            }
            catch (Exception ex) { Status("recovery failed: " + ex.Message); }
            try { if (File.Exists(SelfOldPath)) File.Delete(SelfOldPath); } catch { }
            try
            {
                if (Directory.Exists(StagingDir))
                {
                    foreach (string f in Directory.GetFiles(StagingDir, "*.part"))
                    {
                        try { File.Delete(f); } catch { }
                    }
                }
            }
            catch { }
        }

        public GameVersionInfo GetLocalVersion()
        {
            var v = GameVersionInfo.ReadFrom(RootVersionPath);
            if (v != null) return v;
            return GameVersionInfo.ReadFrom(Path.Combine(GameDir, "version.json"));
        }

        public bool GameInstalled { get { return File.Exists(GameExePath); } }
        public bool PrevAvailable { get { return Directory.Exists(PrevDir) && File.Exists(Path.Combine(PrevDir, "Overcooked2URP.exe")); } }

        public bool IsGameRunning()
        {
            try { return Process.GetProcessesByName("Overcooked2URP").Length > 0; }
            catch { return false; }
        }

        private void SyncRootVersion()
        {
            try
            {
                string src = Path.Combine(GameDir, "version.json");
                if (File.Exists(src)) File.Copy(src, RootVersionPath, true);
            }
            catch { }
        }

        // Returns true when a newer launcher was installed and the caller must exit (code 42)
        // so the restarted instance can continue. False = continue with current launcher.
        public async Task<bool> TrySelfUpdate(RemoteRelease remote)
        {
            if (remote == null || remote.Manifest.LauncherVersion == null || remote.LauncherAssetId == 0) return false;
            Version remoteVer, localVer;
            if (!Version.TryParse(remote.Manifest.LauncherVersion, out remoteVer)) return false;
            if (!Version.TryParse(LauncherVersion, out localVer)) return false;
            if (remoteVer <= localVer) return false;
            Status("launcher update available: " + localVer + " -> " + remoteVer);
            try
            {
                var client = CreateClient();
                if (File.Exists(SelfNewPath)) File.Delete(SelfNewPath);
                await client.DownloadAsset(remote.LauncherAssetId, SelfNewPath, null);
                if (remote.Manifest.LauncherSha256 != null)
                {
                    string h = HashUtil.Sha256File(SelfNewPath);
                    if (!h.Equals(remote.Manifest.LauncherSha256, StringComparison.OrdinalIgnoreCase))
                    {
                        Status("launcher download hash mismatch, keeping current launcher");
                        try { File.Delete(SelfNewPath); } catch { }
                        return false;
                    }
                }
                string selfPath = SelfExePath;
                if (File.Exists(SelfOldPath)) File.Delete(SelfOldPath);
                File.Move(selfPath, SelfOldPath);
                try
                {
                    File.Move(SelfNewPath, selfPath);
                }
                catch
                {
                    File.Move(SelfOldPath, selfPath); // roll back rename
                    throw;
                }
                Status("launcher updated, restarting");
                var psi = new ProcessStartInfo();
                psi.FileName = selfPath;
                psi.Arguments = Environment.GetCommandLineArgs().Length > 1
                    ? string.Join(" ", QuoteArgs(Environment.GetCommandLineArgs(), 1)) + " --self-updated"
                    : "--self-updated";
                psi.WorkingDirectory = RootDir;
                psi.UseShellExecute = false;
                Process.Start(psi);
                return true;
            }
            catch (Exception ex)
            {
                Status("launcher self-update failed (continuing with current): " + ex.Message);
                try { if (File.Exists(SelfNewPath)) File.Delete(SelfNewPath); } catch { }
                try
                {
                    if (!File.Exists(SelfExePath) && File.Exists(SelfOldPath)) File.Move(SelfOldPath, SelfExePath);
                }
                catch { }
                return false;
            }
        }

        private static string[] QuoteArgs(string[] args, int skip)
        {
            var list = new List<string>();
            for (int i = skip; i < args.Length; i++)
            {
                string a = args[i];
                if (a.Contains(" ") || a.Contains("\"")) a = "\"" + a.Replace("\"", "\\\"") + "\"";
                list.Add(a);
            }
            return list.ToArray();
        }

        // Full-zip update. Throws on failure; the installed game is left untouched unless
        // the verified new build is ready to swap in.
        public async Task PerformUpdate(RemoteRelease remote)
        {
            if (IsGameRunning()) throw new Exception("game is running; close it before updating");
            string root = Path.GetPathRoot(RootDir);
            long free = new DriveInfo(root).AvailableFreeSpace;
            if (free < 2200000000L) throw new Exception("not enough free disk space: " + free + " bytes");
            Directory.CreateDirectory(StagingDir);
            string partPath = Path.Combine(StagingDir, "game.zip.part");
            string zipPath = Path.Combine(StagingDir, "game.zip");
            string newDir = Path.Combine(StagingDir, "new");
            try { if (File.Exists(partPath)) File.Delete(partPath); } catch { }
            try { if (File.Exists(zipPath)) File.Delete(zipPath); } catch { }
            if (Directory.Exists(newDir)) Directory.Delete(newDir, true);

            var client = CreateClient();
            Status("downloading " + remote.Manifest.ZipAsset + " (" + remote.Manifest.ZipBytes + " bytes)");
            await client.DownloadAsset(remote.ZipAssetId, partPath, delegate(int p) { Progress(p); });
            File.Move(partPath, zipPath);
            Progress(-1);
            Status("verifying SHA256");
            string hash = HashUtil.Sha256File(zipPath);
            if (remote.Manifest.ZipSha256 == null ||
                !hash.Equals(remote.Manifest.ZipSha256, StringComparison.OrdinalIgnoreCase))
            {
                try { File.Delete(zipPath); } catch { }
                throw new Exception("zip SHA256 mismatch (got " + hash + ")");
            }
            Status("extracting");
            ZipFile.ExtractToDirectory(zipPath, newDir);
            string newExe = Path.Combine(newDir, "Overcooked2URP.exe");
            if (!File.Exists(newExe)) throw new Exception("extracted build has no Overcooked2URP.exe");
            var nv = GameVersionInfo.ReadFrom(Path.Combine(newDir, "version.json"));
            if (nv == null || nv.BuildNumber != remote.Manifest.BuildNumber ||
                !string.Equals(nv.Version, remote.Manifest.GameVersion, StringComparison.Ordinal))
            {
                throw new Exception("extracted version.json does not match manifest");
            }
            Status("swapping game folder");
            if (Directory.Exists(PrevDir)) Directory.Delete(PrevDir, true);
            bool hadGame = Directory.Exists(GameDir);
            if (hadGame) Directory.Move(GameDir, PrevDir);
            try
            {
                Directory.Move(newDir, GameDir);
            }
            catch
            {
                if (hadGame && !Directory.Exists(GameDir) && Directory.Exists(PrevDir))
                    Directory.Move(PrevDir, GameDir);
                throw;
            }
            SyncRootVersion();
            Status("update complete: " + remote.Manifest.GameVersion);
        }

        public void CleanupStaging()
        {
            try
            {
                if (Directory.Exists(StagingDir))
                {
                    foreach (string f in Directory.GetFiles(StagingDir)) { try { File.Delete(f); } catch { } }
                    foreach (string d in Directory.GetDirectories(StagingDir)) { try { Directory.Delete(d, true); } catch { } }
                }
            }
            catch { }
        }

        public void RestorePrev()
        {
            if (!PrevAvailable) throw new Exception("no previous version to restore");
            if (IsGameRunning()) throw new Exception("game is running; close it before restoring");
            string hold = Path.Combine(StagingDir, "rollback-hold");
            Directory.CreateDirectory(StagingDir);
            if (Directory.Exists(hold)) Directory.Delete(hold, true);
            bool hadGame = Directory.Exists(GameDir);
            if (hadGame) Directory.Move(GameDir, hold);
            try
            {
                Directory.Move(PrevDir, GameDir);
            }
            catch
            {
                if (hadGame && !Directory.Exists(GameDir) && Directory.Exists(hold)) Directory.Move(hold, GameDir);
                throw;
            }
            if (hadGame) Directory.Move(hold, PrevDir);
            SyncRootVersion();
            var v = GetLocalVersion();
            Status("restored previous version: " + (v != null ? v.Version : "?"));
        }

        public bool LaunchGame()
        {
            if (!GameInstalled) return false;
            var psi = new ProcessStartInfo();
            psi.FileName = GameExePath;
            psi.WorkingDirectory = GameDir;
            psi.UseShellExecute = true;
            Process.Start(psi);
            Status("game launched");
            return true;
        }
    }

    internal static class Program
    {
        [DllImport("kernel32.dll")]
        private static extern bool FreeConsole();

        private static string RootDir
        {
            get { return Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location); }
        }

        [STAThread]
        private static int Main(string[] args)
        {
            string root = RootDir;
            Log.LogPath = Path.Combine(root, "launcher-log.txt");
            var updater = new Updater(root);
            string mode = null;
            foreach (string a in args)
            {
                if (a == "--auto" || a == "--check" || a == "--update" || a == "--run" || a == "--restore" || a == "--version")
                    mode = a;
            }
            if (mode == null)
            {
                FreeConsole();
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainForm(updater));
                return 0;
            }
            try
            {
                return RunHeadless(updater, mode).GetAwaiter().GetResult();
            }
            catch (Exception ex)
            {
                Log.Write("fatal: " + ex);
                return 3;
            }
        }

        private static async Task<int> RunHeadless(Updater updater, string mode)
        {
            updater.RecoverIfNeeded();
            var local = updater.GetLocalVersion();
            Log.Write("launcher " + updater.LauncherVersion + " mode=" + mode +
                      " local=" + (local != null ? local.Version + " (#" + local.BuildNumber + ")" : "none"));

            if (mode == "--version")
            {
                Console.WriteLine("launcher=" + updater.LauncherVersion);
                Console.WriteLine("game=" + (local != null ? local.Version : "none"));
                return 0;
            }
            if (mode == "--run")
            {
                return updater.LaunchGame() ? 0 : 3;
            }
            if (mode == "--restore")
            {
                try { updater.RestorePrev(); return 0; }
                catch (Exception ex) { Log.Write("restore failed: " + ex.Message); return 3; }
            }

            // --check / --update / --auto need the remote manifest.
            RemoteRelease remote = null;
            try
            {
                remote = await updater.CreateClient().FindLatest();
            }
            catch (Exception ex)
            {
                Log.Write("update check failed (offline?): " + ex.Message);
                if (mode == "--check") return 3;
                if (mode == "--update") return 3;
                // --auto fail-open: launch whatever is installed.
                return updater.LaunchGame() ? 0 : 3;
            }
            if (remote == null)
            {
                Log.Write("no suitable release found");
                if (mode == "--check") return 3;
                if (mode == "--update") return 3;
                return updater.LaunchGame() ? 0 : 3;
            }
            Log.Write("remote=" + remote.Manifest.GameVersion + " (#" + remote.Manifest.BuildNumber + ") tag=" + remote.Tag);

            if (mode == "--check")
            {
                bool newer = local == null || remote.Manifest.BuildNumber > local.BuildNumber;
                Console.WriteLine("local=" + (local != null ? local.Version : "none"));
                Console.WriteLine("remote=" + remote.Manifest.GameVersion);
                Console.WriteLine(newer ? "update-available" : "up-to-date");
                return newer ? 10 : 0;
            }

            bool restarted = await updater.TrySelfUpdate(remote);
            if (restarted) return 42;

            bool updateNeeded = local == null || remote.Manifest.BuildNumber > local.BuildNumber;
            bool updateFailed = false;
            if (updateNeeded)
            {
                try
                {
                    await updater.PerformUpdate(remote);
                }
                catch (Exception ex)
                {
                    updateFailed = true;
                    Log.Write("update failed: " + ex.Message);
                }
                finally
                {
                    updater.CleanupStaging();
                }
            }
            else
            {
                Log.Write("already up to date");
            }

            if (mode == "--update")
            {
                return updateFailed ? 2 : 0;
            }
            // --auto
            bool launched = updater.LaunchGame();
            if (!launched) return 3;
            return updateFailed ? 2 : 0;
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly Updater _updater;
        private readonly Label _lblCurrent;
        private readonly Label _lblLatest;
        private readonly Label _lblStatus;
        private readonly ProgressBar _progress;
        private readonly Button _btnPlay;
        private readonly Button _btnLater;
        private readonly Button _btnRestore;
        private RemoteRelease _remote;
        private bool _updateAvailable;
        private bool _busy;

        public MainForm(Updater updater)
        {
            _updater = updater;
            Text = "Overcooked Launcher";
            Width = 480;
            Height = 250;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;

            _lblCurrent = new Label { Left = 16, Top = 14, Width = 430, Text = "현재 버전: -" };
            _lblLatest = new Label { Left = 16, Top = 40, Width = 430, Text = "최신 버전: 확인 중..." };
            _lblStatus = new Label { Left = 16, Top = 66, Width = 430, Text = "" };
            _progress = new ProgressBar { Left = 16, Top = 96, Width = 430, Height = 18, Style = ProgressBarStyle.Continuous };
            _btnPlay = new Button { Left = 16, Top = 132, Width = 150, Height = 34, Text = "실행", Enabled = false };
            _btnLater = new Button { Left = 176, Top = 132, Width = 110, Height = 34, Text = "나중에", Enabled = false };
            _btnRestore = new Button { Left = 296, Top = 132, Width = 150, Height = 34, Text = "이전 버전으로 복원", Enabled = false };
            Controls.Add(_lblCurrent);
            Controls.Add(_lblLatest);
            Controls.Add(_lblStatus);
            Controls.Add(_progress);
            Controls.Add(_btnPlay);
            Controls.Add(_btnLater);
            Controls.Add(_btnRestore);

            _btnPlay.Click += async delegate { await PlayClicked(); };
            _btnLater.Click += delegate { LaunchAndClose(); };
            _btnRestore.Click += async delegate { await RestoreClicked(); };

            _updater.OnStatus = delegate(string s) { SetStatus(s); };
            _updater.OnProgress = delegate(int p) { SetProgress(p); };

            Shown += async delegate { await InitAsync(); };
        }

        private void SetStatus(string s)
        {
            if (InvokeRequired) { BeginInvoke(new Action(delegate { _lblStatus.Text = s; })); }
            else _lblStatus.Text = s;
        }

        private void SetProgress(int p)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action(delegate { SetProgress(p); }));
                return;
            }
            if (p < 0) { _progress.Style = ProgressBarStyle.Marquee; }
            else { _progress.Style = ProgressBarStyle.Continuous; _progress.Value = Math.Min(100, Math.Max(0, p)); }
        }

        private void RefreshLabels()
        {
            var local = _updater.GetLocalVersion();
            _lblCurrent.Text = "현재 버전: " + (local != null ? local.Version : "없음");
            if (_remote != null)
            {
                _lblLatest.Text = "최신 버전: " + _remote.Manifest.GameVersion + (_updateAvailable ? " (업데이트 있음)" : "");
            }
            _btnPlay.Text = _updateAvailable ? "업데이트 후 실행" : "실행";
            _btnPlay.Enabled = !_busy && (_updateAvailable || _updater.GameInstalled);
            _btnLater.Enabled = !_busy && _updater.GameInstalled;
            _btnRestore.Enabled = !_busy && _updater.PrevAvailable;
        }

        private async Task InitAsync()
        {
            _updater.RecoverIfNeeded();
            RefreshLabels();
            try
            {
                _remote = await _updater.CreateClient().FindLatest();
                if (_remote == null)
                {
                    _lblLatest.Text = "최신 버전: 릴리스 없음";
                }
                else
                {
                    var local = _updater.GetLocalVersion();
                    _updateAvailable = local == null || _remote.Manifest.BuildNumber > local.BuildNumber;
                    if (_updateAvailable)
                    {
                        bool restarted = await _updater.TrySelfUpdate(_remote);
                        if (restarted) { Close(); return; }
                    }
                }
            }
            catch (Exception ex)
            {
                _lblLatest.Text = "최신 버전: 확인 실패 (오프라인)";
                SetStatus(ex.Message);
            }
            RefreshLabels();
        }

        private async Task PlayClicked()
        {
            if (_busy) return;
            if (_updateAvailable && _remote != null)
            {
                _busy = true;
                RefreshLabels();
                try
                {
                    await _updater.PerformUpdate(_remote);
                    _updateAvailable = false;
                }
                catch (Exception ex)
                {
                    SetStatus("업데이트 실패: " + ex.Message);
                    if (_updater.GameInstalled)
                    {
                        var r = MessageBox.Show("업데이트에 실패했습니다. 현재 버전으로 실행할까요?\n\n" + ex.Message,
                            "업데이트 실패", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                        if (r != DialogResult.Yes) { _busy = false; RefreshLabels(); return; }
                    }
                    else
                    {
                        MessageBox.Show(ex.Message, "업데이트 실패", MessageBoxButtons.OK, MessageBoxIcon.Error);
                        _busy = false;
                        RefreshLabels();
                        return;
                    }
                }
                finally
                {
                    _updater.CleanupStaging();
                    _busy = false;
                }
            }
            LaunchAndClose();
        }

        private async Task RestoreClicked()
        {
            if (_busy) return;
            var r = MessageBox.Show("이전 버전으로 복원할까요? 현재 버전은 이전 버전 자리로 보관됩니다.",
                "복원", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (r != DialogResult.Yes) return;
            _busy = true;
            RefreshLabels();
            try
            {
                await Task.Run(delegate { _updater.RestorePrev(); });
                _remote = null;
                _updateAvailable = false;
                _lblLatest.Text = "최신 버전: -";
                SetStatus("복원 완료");
            }
            catch (Exception ex)
            {
                MessageBox.Show(ex.Message, "복원 실패", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            _busy = false;
            RefreshLabels();
        }

        private void LaunchAndClose()
        {
            if (_updater.LaunchGame()) Close();
            else MessageBox.Show("설치된 게임이 없습니다.", "실행 실패", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
