use reqwest::Client;
use serde::Deserialize;
use std::{cmp::Ordering, env};

#[derive(Debug, Deserialize)]
struct Package {
    language: String,
    #[serde(rename = "language_version")]
    language_version: String,
    #[serde(default)]
    installed: bool,
}

const LANGUAGES: &[&str] = &[
    "python", "node", "typescript", "java", "gcc", "mono", "dotnet", "go",
    "rust", "kotlin", "swift", "php", "ruby", "rscript", "nasm", "scala",
    "dart", "lua", "sqlite3", "bash", "pwsh", "julia", "elixir", "haskell",
    "zig", "perl",
];

fn version_parts(value: &str) -> Vec<u64> {
    value
        .split(|character: char| !character.is_ascii_digit())
        .filter(|part| !part.is_empty())
        .take(4)
        .map(|part| part.parse().unwrap_or(0))
        .collect()
}

fn compare_versions(left: &str, right: &str) -> Ordering {
    let mut a = version_parts(left);
    let mut b = version_parts(right);
    a.resize(4, 0);
    b.resize(4, 0);
    a.cmp(&b)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();

    let api = env::var("PISTON_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:2000/api/v2".to_owned())
        .trim_end_matches('/')
        .to_owned();
    let http = Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()?;

    let packages: Vec<Package> = http
        .get(format!("{api}/packages"))
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;

    for language in LANGUAGES {
        let Some(package) = packages
            .iter()
            .filter(|package| package.language == *language)
            .max_by(|left, right| compare_versions(&left.language_version, &right.language_version))
        else {
            println!("— {language}: no disponible en este servidor Piston");
            continue;
        };

        if package.installed {
            println!("✓ {} {}", package.language, package.language_version);
            continue;
        }

        let response = http
            .post(format!("{api}/packages"))
            .json(&serde_json::json!({
                "language": package.language,
                "version": package.language_version
            }))
            .send()
            .await?;

        if response.status().is_success() {
            println!("✓ {} {} instalado", package.language, package.language_version);
        } else {
            let status = response.status();
            let detail = response.text().await.unwrap_or_default();
            eprintln!("✗ {} {} ({status}): {}", package.language, package.language_version, detail);
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::compare_versions;
    use std::cmp::Ordering;

    #[test]
    fn compares_numeric_versions_not_lexicographically() {
        assert_eq!(compare_versions("10.0.0", "9.9.9"), Ordering::Greater);
        assert_eq!(compare_versions("3.10", "3.9"), Ordering::Greater);
    }
}
