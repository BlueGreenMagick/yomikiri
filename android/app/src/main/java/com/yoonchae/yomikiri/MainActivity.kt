package com.yoonchae.yomikiri

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.tooling.preview.Preview
import androidx.lifecycle.lifecycleScope
import com.yoonchae.yomikiri.ui.theme.YomikiriTheme
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private lateinit var appEnv: AppEnvironment

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        appEnv = AppEnvironment(this)

        enableEdgeToEdge()
        setContent {
            YomikiriTheme {
                AppContent(appEnv = appEnv)
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        lifecycleScope.launch(NonCancellable) {
            appEnv.close()
        }
    }
}

@Composable
fun AppContent(
    appEnv: AppEnvironment,
    modifier: Modifier = Modifier,
) {
    MainView(appEnv = appEnv, modifier = modifier)
}

@Preview(showBackground = true)
@Composable
fun AppContentPreview() {
    YomikiriTheme {
        AppContent(appEnv = AppEnvironment(context = LocalContext.current))
    }
}
