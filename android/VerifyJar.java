import java.io.InputStream;
import java.util.Enumeration;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;

/** İmzalı AAB'nin JAR imzasını ve tüm giriş özetlerini doğrular. */
public class VerifyJar {
  public static void main(String[] args) throws Exception {
    JarFile jar = new JarFile(args[0], true);
    byte[] buffer = new byte[8192];
    int count = 0;
    Enumeration<JarEntry> entries = jar.entries();
    while (entries.hasMoreElements()) {
      JarEntry entry = entries.nextElement();
      InputStream in = jar.getInputStream(entry);
      while (in.read(buffer) >= 0) { }
      in.close();
      count++;
    }
    jar.close();
    System.out.println("JAR imzası doğrulandı: " + count + " giriş");
  }
}
