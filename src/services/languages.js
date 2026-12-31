// Lenguajes del editor: id → [nombre, lenguaje en Piston (o 'browser'/'html'), código inicial].
const c=(m)=>`// ${m}\n`;
export const LANGUAGES={
  python:['Python','python','print("Hola")'],
  javascript:['JavaScript','browser','console.log("Hola");'],
  typescript:['TypeScript','typescript','const msg: string = "Hola";\nconsole.log(msg);'],
  java:['Java','java','public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hola");\n  }\n}'],
  c:['C','c','#include <stdio.h>\nint main(void) {\n  printf("Hola\\n");\n  return 0;\n}'],
  cpp:['C++','c++','#include <iostream>\nint main() {\n  std::cout << "Hola\\n";\n}'],
  csharp:['C# (Mono)','csharp','using System;\nclass Program {\n  static void Main() { Console.WriteLine("Hola"); }\n}'],
  dotnet:['C# (.NET)','csharp.net','using System;\nConsole.WriteLine("Hola");'],
  fsharp:['F# (.NET)','fsharp.net','printfn "Hola"'],
  vbnet:['Visual Basic (.NET)','basic.net','Module Program\n  Sub Main()\n    System.Console.WriteLine("Hola")\n  End Sub\nEnd Module'],
  go:['Go','go','package main\nimport "fmt"\nfunc main() {\n  fmt.Println("Hola")\n}'],
  rust:['Rust','rust','fn main() {\n    println!("Hola");\n}'],
  kotlin:['Kotlin','kotlin','fun main() {\n  println("Hola")\n}'],
  swift:['Swift','swift','print("Hola")'],
  php:['PHP','php','<?php\necho "Hola\\n";'],
  ruby:['Ruby','ruby','puts "Hola"'],
  r:['R','rscript','cat("Hola\\n")'],
  nasm:['Ensamblador x86-64 (NASM)','nasm','section .data\nmsg db "Hola", 10\nsection .text\nglobal _start\n_start:\n  mov rax, 1\n  mov rdi, 1\n  mov rsi, msg\n  mov rdx, 5\n  syscall\n  mov rax, 60\n  xor rdi, rdi\n  syscall'],
  scala:['Scala','scala','object Main extends App {\n  println("Hola")\n}'],
  dart:['Dart','dart','void main() {\n  print("Hola");\n}'],
  lua:['Lua','lua','print("Hola")'],
  sql:['SQL (SQLite)','sqlite3',"SELECT 'Hola';"],
  bash:['Bash','bash','echo "Hola"'],
  powershell:['PowerShell','powershell','Write-Output "Hola"'],
  julia:['Julia','julia','println("Hola")'],
  elixir:['Elixir','elixir','IO.puts("Hola")'],
  haskell:['Haskell','haskell','main :: IO ()\nmain = putStrLn "Hola"'],
  zig:['Zig','zig','const std = @import("std");\npub fn main() !void {\n    try std.io.getStdOut().writer().print("Hola\\n", .{});\n}'],
  perl:['Perl','perl','print "Hola\\n";'],
  html:['HTML y CSS','html','<!-- El texto visible de la página es tu salida -->\n<p>Hola</p>']
};
export const normalizeOutput=s=>String(s??'').replace(/\r/g,'').split('\n').map(l=>l.trimEnd()).join('\n').trim();

// Acepta mensajes de petición antes del resultado («Ingresa un número: 475»): deben terminar en «:» o «?».
export const matchesOutput=(out,want)=>{
  const o=normalizeOutput(out);
  return o===want||(o.endsWith(want)&&/[:?]\s*$/.test(o.slice(0,-want.length)));
};
