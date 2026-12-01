import requests

def get_twitter_profile_pic(username):
    """
    Busca a URL da foto de perfil do Twitter usando o unavatar.io.
    Remove o '@' se o usuário digitar.
    """
    username = username.replace("@", "").strip()
    if not username:
        return None
    
    # O unavatar redireciona para a imagem. Vamos verificar se o usuário existe.
    url = f"https://unavatar.io/x/{username}"
    
    # Faz um HEAD request para ver se a imagem existe sem baixar ela toda
    response = requests.head(url, allow_redirects=True, timeout=5)
    if response.status_code == 200:
        return url
    if response.status_code == 404:
        return None
    response.raise_for_status()
    return None