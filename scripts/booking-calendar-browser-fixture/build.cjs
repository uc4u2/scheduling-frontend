const path = require("node:path");
const fs = require("node:fs");
const { createRequire } = require("node:module");
const frontend = path.resolve(__dirname, "../..");
const next = process.env.SCHEDULAA_TENANT_WEB_DIR || path.resolve(frontend, "../tenant-web-next");
const output = process.env.BOOKING_BROWSER_OUTPUT;
const addService = process.env.BOOKING_ADD_SERVICE_FIXTURE === "1";
if (!output) throw new Error("Set BOOKING_BROWSER_OUTPUT to a temporary output directory");
const modules = path.join(frontend, "node_modules");
const nextModules = path.join(next, "node_modules");
const webpack = require(path.join(modules, "webpack"));
const nextRequire = createRequire(path.join(next, "package.json"));
fs.mkdirSync(output, { recursive: true });
const babel = {
  loader: path.join(modules, "babel-loader"),
  options: { babelrc: false, configFile: false, presets: [
    [path.join(modules, "@babel/preset-react"), { runtime: "automatic" }],
    path.join(modules, "@babel/preset-typescript"),
  ] },
};
function compile(entry, filename, nextEntry = false) {
  return new Promise((resolve, reject) => webpack({
    mode: "development", devtool: false,
    entry: path.join(__dirname, entry),
    output: { path: output, filename, chunkFilename: "[name].chunk.js", publicPath: "/" },
    resolve: { extensions: [".js", ".jsx", ".ts", ".tsx", ".json"],
      modules: nextEntry ? [nextModules, modules, "node_modules"] : [modules, "node_modules"],
      alias: nextEntry ? { "@next": next, "@": next, react: path.join(nextModules,"react"), "react-dom": path.join(nextModules,"react-dom") } : {} },
    module: { rules: [
      { test: /\.[jt]sx?$/, exclude: /node_modules/, use: babel },
      { test: /\.css$/, use: [path.join(modules,"style-loader"),path.join(modules,"css-loader")] },
    ] },
    plugins: nextEntry ? [] : [
      new webpack.NormalModuleReplacementPlugin(/(?:\/utils\/api|^\.\/api)(?:\.js)?$/, resource => { if (resource.context !== __dirname) resource.request = path.join(__dirname,addService ? "add-service-api.js" : "api.js"); }),
      new webpack.NormalModuleReplacementPlugin(/(?:^\.\/(PublicPageShell|TenantTransactionalShell)$|\/website\/SiteFrame$)/, path.join(__dirname,"shell.jsx")),
      new webpack.DefinePlugin({"process.env":JSON.stringify({NODE_ENV:"development",REACT_APP_API_URL:"http://booking-fixture.test"})}),
    ],
    optimization: { minimize: false },
  }, (err, stats) => {
    if (err || stats.hasErrors()) reject(err || new Error(stats.toString({all:false,errors:true,errorDetails:true})));
    else { console.log(`Compiled ${filename}`); resolve(); }
  }));
}
(async () => {
  await compile(addService ? "add-service-entry.jsx" : "entry.jsx", "bundle.js");
  await compile(addService ? "add-service-next-entry.jsx" : "next-entry.jsx", "next-bundle.js", true);
  const postcss = nextRequire("postcss");
  const tailwind = nextRequire("@tailwindcss/postcss");
  // Compile the actual renderer stylesheet and modal classes for the outer fixture.
  const cssPath = path.join(next,"app/globals.css");
  const css = await postcss([tailwind({base:next})]).process(fs.readFileSync(cssPath,"utf8"),{from:cssPath});
  fs.writeFileSync(path.join(output,"next.css"),css.css);
  console.log("Compiled renderer CSS");
})().catch(err=>{ console.error(err); process.exitCode=1; });
